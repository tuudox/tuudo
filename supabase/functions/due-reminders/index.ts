import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { buildFinanceDueAlerts } from '../_shared/finance-due-alerts.mjs';

type Preferences = { days_ahead: number; excluded_account_ids: string[]; excluded_card_ids: string[] };
type PushSubscription = { id: string; endpoint: string; subscription: Record<string, unknown> };

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const publicKey = "BNMNI3XGZQbj2GMDSBkv3x4wcPRcnaifMh2cEVYAygaXh-yB5LTo_2tp0acTIekThpIvz_pBvAUl72oQNMD-KOA";
const defaultPreferences: Preferences = { days_ahead: 14, excluded_account_ids: [], excluded_card_ids: [] };
const admin = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

function daysBetween(today: string, dueDate: string) { return Math.round((Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000); }
function dateInSaoPaulo() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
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
      const reminders = buildFinanceDueAlerts(state, preferences, today);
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
