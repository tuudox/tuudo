import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { buildFinanceDueAlerts } from '../_shared/finance-due-alerts.mjs';
import { claimTelegramBudgetAlerts, formatTelegramBudgetAlerts, releaseTelegramBudgetAlerts } from '../_shared/telegram-budget-alerts.mjs';

type Preferences = { days_ahead: number; excluded_account_ids: string[]; excluded_card_ids: string[]; budget_alerts_enabled: boolean; budget_alert_threshold: number };
type PushSubscription = { id: string; endpoint: string; subscription: Record<string, unknown> };

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const telegramBotToken = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const publicKey = "BNMNI3XGZQbj2GMDSBkv3x4wcPRcnaifMh2cEVYAygaXh-yB5LTo_2tp0acTIekThpIvz_pBvAUl72oQNMD-KOA";
const defaultPreferences: Preferences = { days_ahead: 14, excluded_account_ids: [], excluded_card_ids: [], budget_alerts_enabled: false, budget_alert_threshold: 80 };
const admin = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

function daysBetween(today: string, dueDate: string) { return Math.round((Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000); }
function dateInSaoPaulo() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
function monthInSaoPaulo() { return dateInSaoPaulo().slice(0, 7); }
function stateFrom(value: unknown) { return value && typeof value === 'object' ? value as Record<string, unknown> : null; }
function allowedPushEndpoint(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "fcm.googleapis.com" || url.hostname === "web.push.apple.com"
      || url.hostname.endsWith(".push.apple.com") || url.hostname === "updates.push.services.mozilla.com"
      || url.hostname.endsWith(".push.services.mozilla.com") || url.hostname.endsWith(".notify.windows.com"));
  } catch { return false; }
}
Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token || !admin) return new Response("Unauthorized", { status: 401 });
  try {
    const { data: authorized, error: authError } = await admin.rpc("verify_push_cron_token", { candidate: token });
    if (authError || authorized !== true) return new Response("Unauthorized", { status: 401 });
    if (vapidPrivateKey) webpush.setVapidDetails("https://tuudo-tuudox.vercel.app", publicKey, vapidPrivateKey);

    const today = dateInSaoPaulo();
    const [snapshotsResult, preferencesResult, subscriptionsResult, budgetsResult] = await Promise.all([
      admin.from("finance_snapshots").select("user_id,state"),
      admin.from("finance_notification_preferences").select("user_id,days_ahead,excluded_account_ids,excluded_card_ids,budget_alerts_enabled,budget_alert_threshold"),
      admin.from("web_push_subscriptions").select("id,user_id,endpoint,subscription"),
      admin.from("category_budgets").select("user_id,month,currency,category,limit_cents").gt("limit_cents", 0),
    ]);
    if (snapshotsResult.error || preferencesResult.error || subscriptionsResult.error || budgetsResult.error) throw new Error("reminder_data_read_failed");

    let telegramSent = 0;
    if (telegramBotToken) {
      const connections = await admin.from("telegram_connections").select("user_id,chat_id");
      if (connections.error) throw new Error("telegram_connection_read_failed");
      for (const connection of connections.data || []) {
        let alerts: Awaited<ReturnType<typeof claimTelegramBudgetAlerts>> = [];
        try {
          alerts = await claimTelegramBudgetAlerts(admin, connection.user_id, monthInSaoPaulo());
          if (!alerts.length) continue;
          const text = `⚠️ <b>Atenção aos limites de orçamento</b>\n\n${formatTelegramBudgetAlerts(alerts)}\n\nConfira os detalhes em Finanças no TUUDO.`;
          const response = await fetch(`https://api.telegram.org/bot${telegramBotToken}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: connection.chat_id, text, parse_mode: "HTML", disable_web_page_preview: true }),
          });
          if (!response.ok) {
            await releaseTelegramBudgetAlerts(admin, connection.user_id, alerts);
            continue;
          }
          telegramSent++;
        } catch {
          if (alerts.length) await releaseTelegramBudgetAlerts(admin, connection.user_id, alerts);
        }
      }
    }
    if (!vapidPrivateKey) return Response.json({ processed: true, sent: telegramSent, removed: 0, channel: "telegram" });
    webpush.setVapidDetails("https://tuudo-tuudox.vercel.app", publicKey, vapidPrivateKey);

    const preferencesByUser = new Map((preferencesResult.data || []).map(row => [row.user_id, row as Preferences & { user_id: string }]));
    const subscriptionsByUser = new Map<string, PushSubscription[]>();
    const budgetsByUser = new Map<string, Array<{ month: string; currency: string; category: string; limit_cents: number }>>();
    for (const row of budgetsResult.data || []) budgetsByUser.set(row.user_id, [...(budgetsByUser.get(row.user_id) || []), row]);
    for (const row of subscriptionsResult.data || []) {
      const subscription = row as PushSubscription & { user_id: string };
      if (!allowedPushEndpoint(subscription.endpoint)) continue;
      subscriptionsByUser.set(subscription.user_id, [...(subscriptionsByUser.get(subscription.user_id) || []), subscription]);
    }

    let sent = 0;
    let removed = 0;
    for (const snapshotRow of snapshotsResult.data || []) {
      const preferences = preferencesByUser.get(snapshotRow.user_id) || defaultPreferences;
      const subscriptions = subscriptionsByUser.get(snapshotRow.user_id) || [];
      const state = stateFrom(snapshotRow.state);
      if (!state || subscriptions.length === 0) continue;
      const reminders = buildFinanceDueAlerts(state, preferences, today);
      const currentMonth = monthInSaoPaulo();
      const budgetAlerts: Array<{ key: string; percent: number; currency: string }> = [];
      const links = Array.isArray(state.invoiceLinks) ? state.invoiceLinks as Array<{ movementIds?: string[] }> : [];
      const linkedMovementIds = new Set(links.flatMap(link => link.movementIds || []));
      if (preferences.budget_alerts_enabled) {
        for (const budget of budgetsByUser.get(snapshotRow.user_id) || []) {
          if (budget.month.slice(0, 7) !== currentMonth || !Number.isFinite(budget.limit_cents) || budget.limit_cents <= 0) continue;
          const accountIds = new Set((Array.isArray(state.accounts) ? state.accounts as Array<{ id: string; currency: string }> : []).filter(account => account.currency === budget.currency).map(account => account.id));
          const movementTotal = (Array.isArray(state.movements) ? state.movements as Array<{ id: string; accountId: string; date: string; type: string; category: string; cents: number }> : [])
            .filter(item => item.type === "despesa" && item.date.startsWith(currentMonth) && item.category === budget.category && accountIds.has(item.accountId) && !linkedMovementIds.has(item.id))
            .reduce((sum, item) => sum + Math.max(0, Number(item.cents) || 0), 0);
          const chargeTotal = budget.currency === "BRL" && Array.isArray(state.charges)
            ? (state.charges as Array<{ month: string; category: string; cents: number }>).filter(item => item.month === currentMonth && item.category === budget.category).reduce((sum, item) => sum + Math.max(0, Number(item.cents) || 0), 0)
            : 0;
          const percent = Math.floor((movementTotal + chargeTotal) * 100 / budget.limit_cents);
          if (percent >= preferences.budget_alert_threshold) budgetAlerts.push({ key: `budget:${currentMonth}:${budget.currency}:${encodeURIComponent(budget.category)}`, percent, currency: budget.currency });
        }
      }
      if (reminders.length === 0 && budgetAlerts.length === 0) continue;

      const alertKeys = [...reminders.map(item => item.key), ...budgetAlerts.map(item => item.key)];
      const { data: deliveries, error: deliveryError } = await admin.from("finance_notification_deliveries")
        .select("alert_key,last_sent_on").eq("user_id", snapshotRow.user_id).in("alert_key", alertKeys);
      if (deliveryError) throw new Error("reminder_delivery_state_read_failed");
      const lastSent = new Map((deliveries || []).map(row => [row.alert_key, row.last_sent_on]));
      const eligible = reminders.filter(reminder => {
        const previous = lastSent.get(reminder.key);
        if (!previous) return true;
        if (previous >= today) return false;
        if (reminder.daysUntilDue === 0) return true;
        if (reminder.daysUntilDue < 0) return daysBetween(previous, today) >= 7;
        return false;
      });
      const eligibleBudget = budgetAlerts.filter(alert => !lastSent.has(alert.key));
      if (eligible.length === 0 && eligibleBudget.length === 0) continue;

      let userSent = false;
      for (const subscription of subscriptions) {
        try {
          const budgetAlert = eligibleBudget[0];
          const categoryCount = eligibleBudget.length;
          const budgetProgress = categoryCount === 1
            ? "1 categoria atingiu"
            : `${categoryCount} categorias atingiram`;
          const limitPhrase = categoryCount === 1 ? "do limite mensal" : "dos respectivos limites mensais";
          const messages = [
            ...(budgetAlert ? [{ title: "Atenção aos limites de orçamento", body: `${budgetProgress} ${preferences.budget_alert_threshold}% ou mais ${limitPhrase}. Toque para conferir.`, url: "/financas?view=budget" }] : []),
            ...(eligible.length ? [{ title: "Lembrete de vencimento", body: "Há contas ou faturas próximas do vencimento. Abra o TUUDO para conferir.", url: "/financas" }] : []),
          ];
          for (const message of messages) {
            await webpush.sendNotification(subscription.subscription, JSON.stringify(message), { TTL: 86_400 });
            sent++;
            userSent = true;
          }
        } catch (error) {
          const statusCode = typeof error === "object" && error && "statusCode" in error ? Number((error as { statusCode: unknown }).statusCode) : 0;
          if (statusCode === 404 || statusCode === 410) {
            await admin.from("web_push_subscriptions").delete().eq("id", subscription.id);
            removed++;
          }
        }
      }
      if (userSent) {
        const { error } = await admin.from("finance_notification_deliveries").upsert(
          [...eligible.map(reminder => ({ user_id: snapshotRow.user_id, alert_key: reminder.key, last_sent_on: today })), ...eligibleBudget.map(alert => ({ user_id: snapshotRow.user_id, alert_key: alert.key, last_sent_on: today }))],
          { onConflict: "user_id,alert_key" },
        );
        if (error) throw new Error("reminder_delivery_state_save_failed");
      }
    }
    return Response.json({ processed: true, sent: sent + telegramSent, removed });
  } catch {
    return new Response("Reminder delivery failed", { status: 500 });
  }
});
