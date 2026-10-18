import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";

type Account = { id: string; name: string; currency: string };
type Movement = { id: string; accountId: string; type: string; status: string; date: string; cents: number };
type Card = { id: string; name: string; dueDay: number; active?: boolean; defaultAccountId?: string };
type Charge = { id: string; cardId: string; month: string; status: string; cents: number };
type InvoiceLink = { cardId: string; month: string; accountId?: string; movementIds: string[]; adjustments?: { cents: number }[] };
type FinanceState = { accounts: Account[]; movements: Movement[]; cards: Card[]; charges: Charge[]; invoiceLinks?: InvoiceLink[]; investments?: { accountId?: string }[]; investmentOperations?: { accountId?: string }[] };
type Preferences = { days_ahead: number; excluded_account_ids: string[]; excluded_card_ids: string[] };
type Reminder = { key: string; daysUntilDue: number };
type PushSubscription = { id: string; endpoint: string; subscription: Record<string, unknown> };

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const publicKey = "BNMNI3XGZQbj2GMDSBkv3x4wcPRcnaifMh2cEVYAygaXh-yB5LTo_2tp0acTIekThpIvz_pBvAUl72oQNMD-KOA";
const defaultPreferences: Preferences = { days_ahead: 14, excluded_account_ids: [], excluded_card_ids: [] };
const admin = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

function validDate(value: unknown): value is string { return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T12:00:00Z`)); }
function daysBetween(today: string, dueDate: string) { return Math.round((Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000); }
function dateInSaoPaulo() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
function invoiceDueDate(month: string, dueDay: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return `${year}-${String(monthNumber).padStart(2, "0")}-${String(Math.min(dueDay, lastDay)).padStart(2, "0")}`;
}
function numeric(value: unknown) { return typeof value === "number" && Number.isFinite(value) ? Math.round(value) : 0; }
function stateFrom(value: unknown): FinanceState | null {
  if (!value || typeof value !== "object") return null;
  const state = value as Record<string, unknown>;
  if (!Array.isArray(state.accounts) || !Array.isArray(state.movements) || !Array.isArray(state.cards) || !Array.isArray(state.charges)) return null;
  return state as unknown as FinanceState;
}
function allowedPushEndpoint(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "fcm.googleapis.com" || url.hostname === "web.push.apple.com"
      || url.hostname.endsWith(".push.apple.com") || url.hostname === "updates.push.services.mozilla.com"
      || url.hostname.endsWith(".push.services.mozilla.com") || url.hostname.endsWith(".notify.windows.com"));
  } catch { return false; }
}
function buildReminders(state: FinanceState, preferences: Preferences, today: string) {
  const excludedAccounts = new Set(preferences.excluded_account_ids || []);
  const excludedCards = new Set(preferences.excluded_card_ids || []);
  const investmentAccountIds = new Set([
    ...(state.investments || []).map(item => item.accountId),
    ...(state.investmentOperations || []).map(item => item.accountId),
  ].filter((id): id is string => typeof id === "string"));
  const isInvestmentAccount = (account: Account) => investmentAccountIds.has(account.id) || /nomad|rico/i.test(account.name);
  const links = state.invoiceLinks || [];
  const linkedMovementIds = new Set(links.flatMap(link => link.movementIds || []));
  const reminders: Reminder[] = [];

  for (const movement of state.movements) {
    const account = state.accounts.find(item => item.id === movement.accountId);
    if (movement.type !== "despesa" || movement.status !== "pendente" || numeric(movement.cents) <= 0
      || linkedMovementIds.has(movement.id) || !account || isInvestmentAccount(account) || excludedAccounts.has(account.id)
      || !validDate(movement.date)) continue;
    const daysUntilDue = daysBetween(today, movement.date);
    if (daysUntilDue <= preferences.days_ahead) reminders.push({ key: `movement:${movement.id}`, daysUntilDue });
  }

  for (const card of state.cards) {
    if (excludedCards.has(card.id) || !Number.isInteger(card.dueDay) || card.dueDay < 1 || card.dueDay > 31) continue;
    const months = new Set(state.charges.filter(charge => charge.cardId === card.id && charge.status === "aberta").map(charge => charge.month));
    for (const month of months) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) continue;
      const cardCharges = state.charges.filter(charge => charge.cardId === card.id && charge.month === month && charge.status === "aberta");
      const open = cardCharges.reduce((total, charge) => total + numeric(charge.cents), 0);
      const link = links.find(item => item.cardId === card.id && item.month === month);
      const linkedIds = new Set(link?.movementIds || []);
      const paid = state.movements.filter(movement => linkedIds.has(movement.id) && movement.status === "pago").reduce((total, movement) => total + Math.max(0, numeric(movement.cents)), 0);
      const reserved = state.movements.filter(movement => linkedIds.has(movement.id) && movement.status === "pendente").reduce((total, movement) => total + Math.max(0, numeric(movement.cents)), 0);
      const adjustments = (link?.adjustments || []).reduce((total, adjustment) => total + numeric(adjustment.cents), 0);
      if (Math.max(0, open + adjustments - paid - reserved) <= 0) continue;
      const daysUntilDue = daysBetween(today, invoiceDueDate(month, card.dueDay));
      if (daysUntilDue <= preferences.days_ahead) reminders.push({ key: `card:${card.id}:${month}`, daysUntilDue });
    }
  }
  return reminders;
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token || !admin) return new Response("Unauthorized", { status: 401 });
  try {
    const { data: authorized, error: authError } = await admin.rpc("verify_push_cron_token", { candidate: token });
    if (authError || authorized !== true) return new Response("Unauthorized", { status: 401 });
    if (!vapidPrivateKey) return Response.json({ processed: false, reason: "push_not_configured" });
    webpush.setVapidDetails("https://tuudo-tuudox.vercel.app", publicKey, vapidPrivateKey);

    const today = dateInSaoPaulo();
    const [snapshotsResult, preferencesResult, subscriptionsResult] = await Promise.all([
      admin.from("finance_snapshots").select("user_id,state"),
      admin.from("finance_notification_preferences").select("user_id,days_ahead,excluded_account_ids,excluded_card_ids"),
      admin.from("web_push_subscriptions").select("id,user_id,endpoint,subscription"),
    ]);
    if (snapshotsResult.error || preferencesResult.error || subscriptionsResult.error) throw new Error("reminder_data_read_failed");

    const preferencesByUser = new Map((preferencesResult.data || []).map(row => [row.user_id, row as Preferences & { user_id: string }]));
    const subscriptionsByUser = new Map<string, PushSubscription[]>();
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
      const reminders = buildReminders(state, preferences, today);
      if (reminders.length === 0) continue;

      const { data: deliveries, error: deliveryError } = await admin.from("finance_notification_deliveries")
        .select("alert_key,last_sent_on").eq("user_id", snapshotRow.user_id).in("alert_key", reminders.map(item => item.key));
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
      if (eligible.length === 0) continue;

      let userSent = false;
      for (const subscription of subscriptions) {
        try {
          await webpush.sendNotification(subscription.subscription, JSON.stringify({
            title: "Lembrete de vencimento",
            body: "Há contas ou faturas próximas do vencimento. Abra o TUUDO para conferir.",
          }), { TTL: 86_400 });
          sent++;
          userSent = true;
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
          eligible.map(reminder => ({ user_id: snapshotRow.user_id, alert_key: reminder.key, last_sent_on: today })),
          { onConflict: "user_id,alert_key" },
        );
        if (error) throw new Error("reminder_delivery_state_save_failed");
      }
    }
    return Response.json({ processed: true, sent, removed });
  } catch {
    return new Response("Reminder delivery failed", { status: 500 });
  }
});
