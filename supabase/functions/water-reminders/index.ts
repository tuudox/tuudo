import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
import { adaptiveReminder } from './adaptive-reminder.mjs';

const url = Deno.env.get('SUPABASE_URL') || '';
const serviceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const vapid = Deno.env.get('VAPID_PRIVATE_KEY') || '';
const telegramToken = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
const publicKey = 'BNMNI3XGZQbj2GMDSBkv3x4wcPRcnaifMh2cEVYAygaXh-yB5LTo_2tp0acTIekThpIvz_pBvAUl72oQNMD-KOA';
const zone = 'America/Sao_Paulo';
type WaterPreference = { user_id: string; enabled: boolean; target_ml: number; interval_minutes: number; start_time: string; end_time: string };
type Subscription = { id: string; endpoint: string; subscription: Record<string, unknown> };
const admin = url && serviceRole ? createClient(url, serviceRole, { auth: { persistSession: false, autoRefreshToken: false } }) : null;

function localParts(date = new Date()) {
  const values = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const part = (type: string) => values.find(item => item.type === type)?.value || '';
  return { date: `${part('year')}-${part('month')}-${part('day')}`, minute: Number(part('hour')) * 60 + Number(part('minute')) };
}
function minutes(value: string) { const match = /^(\d{2}):(\d{2})/.exec(value); return match ? Number(match[1]) * 60 + Number(match[2]) : -1; }
function allowedEndpoint(endpoint: string) {
  try { const host = new URL(endpoint); return host.protocol === 'https:' && (host.hostname === 'fcm.googleapis.com' || host.hostname === 'web.push.apple.com' || host.hostname.endsWith('.push.apple.com') || host.hostname === 'updates.push.services.mozilla.com' || host.hostname.endsWith('.push.services.mozilla.com') || host.hostname.endsWith('.notify.windows.com')); }
  catch { return false; }
}
async function telegramSend(chatId: string, text: string, keyboard: unknown) {
  const response = await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', reply_markup: keyboard, disable_web_page_preview: true }), signal: AbortSignal.timeout(12_000) });
  const payload = await response.json().catch(() => ({})) as { ok?: boolean };
  if (!response.ok || !payload.ok) throw new Error('telegram_water_delivery_failed');
}

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!admin) return new Response('Unavailable', { status: 503 });
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return new Response('Unauthorized', { status: 401 });
  const authorized = await admin.rpc('verify_push_cron_token', { candidate: token });
  if (authorized.error || authorized.data !== true) return new Response('Unauthorized', { status: 401 });
  if (vapid) webpush.setVapidDetails('https://tuudo-tuudox.vercel.app', publicKey, vapid);
  try {
    const now = localParts();
    const [prefsResult, subscriptionsResult, telegramPrefsResult, telegramConnectionsResult] = await Promise.all([
      admin.from('water_preferences').select('user_id,enabled,target_ml,interval_minutes,start_time,end_time'),
      admin.from('web_push_subscriptions').select('id,user_id,endpoint,subscription'),
      admin.from('telegram_water_preferences').select('user_id,enabled').eq('enabled', true),
      admin.from('telegram_connections').select('user_id,chat_id'),
    ]);
    if (prefsResult.error || subscriptionsResult.error || telegramPrefsResult.error || telegramConnectionsResult.error) throw new Error('water_reminder_data_read_failed');
    const subscriptionsByUser = new Map<string, Subscription[]>();
    for (const row of subscriptionsResult.data || []) { const item = row as Subscription & { user_id: string }; if (allowedEndpoint(item.endpoint)) subscriptionsByUser.set(item.user_id, [...(subscriptionsByUser.get(item.user_id) || []), item]); }
    const telegramEnabled = new Set((telegramPrefsResult.data || []).map(row => row.user_id));
    const chatByUser = new Map((telegramConnectionsResult.data || []).map(row => [row.user_id, String(row.chat_id)]));
    const weekday = new Date(`${now.date}T12:00:00Z`).getUTCDay();
    const isWeekend = weekday === 0 || weekday === 6;
    const eligible = (prefsResult.data || []).map(row => {
      const pref = row as WaterPreference;
      const configuredStart = minutes(pref.start_time), start = isWeekend ? Math.max(configuredStart, 8 * 60) : configuredStart;
      const startTime = start < 0 ? pref.start_time : `${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`;
      const end = minutes(pref.end_time), offset = now.minute - start;
      const push = Boolean(pref.enabled && vapid && (subscriptionsByUser.get(pref.user_id) || []).length);
      const telegram = Boolean(telegramEnabled.has(pref.user_id) && telegramToken && chatByUser.has(pref.user_id));
      return { ...pref, start_time: startTime, push, telegram, offset, slot: Math.floor(offset / 15), inWindow: start >= 0 && end > start && offset >= 0 && offset < end - start };
    }).filter(item => item.inWindow && (item.push || item.telegram));
    if (!eligible.length) return Response.json({ sent: 0 });
    const nextDate = new Date(`${now.date}T12:00:00Z`); nextDate.setUTCDate(nextDate.getUTCDate() + 1);
    const tomorrow = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(nextDate);
    const start = new Date(`${now.date}T00:00:00-03:00`).toISOString(), end = new Date(`${tomorrow}T00:00:00-03:00`).toISOString();
    const intakes = await admin.from('water_intakes').select('user_id,amount_ml').in('user_id', eligible.map(item => item.user_id)).gte('consumed_at', start).lt('consumed_at', end);
    if (intakes.error) throw new Error('water_intake_read_failed');
    const totalByUser = new Map<string, number>();
    for (const item of intakes.data || []) totalByUser.set(item.user_id, (totalByUser.get(item.user_id) || 0) + Number(item.amount_ml || 0));
    let sent = 0, removed = 0;
    for (const pref of eligible) {
      const total = totalByUser.get(pref.user_id) || 0;
      if (total >= pref.target_ml) continue;
      const pacing = adaptiveReminder(pref, now.minute, total);
      if (pref.offset % pacing.interval >= 15) continue;
      const percent = Math.min(100, Math.round(total / Math.max(1, pref.target_ml) * 100));
      const message = `Você registrou ${total.toLocaleString('pt-BR')} de ${pref.target_ml.toLocaleString('pt-BR')} ml hoje (${percent}% da meta). Ritmo esperado até agora: cerca de ${pacing.expectedMl.toLocaleString('pt-BR')} ml.\nSugestão para este lembrete: ${pacing.suggestedMl} ml.`;
      if (pref.push) {
        const claim = await admin.from('water_reminder_deliveries').insert({ user_id: pref.user_id, local_date: now.date, slot_number: pref.slot });
        if (claim.error && claim.error.code !== '23505') throw new Error('water_push_claim_failed');
        if (!claim.error) {
          let delivered = false;
          for (const subscription of subscriptionsByUser.get(pref.user_id) || []) {
            try { await webpush.sendNotification(subscription.subscription, JSON.stringify({ kind: 'water-reminder', title: 'Hora de se hidratar', body: message, url: '/agua', tag: `tuudo-water-${now.date}-${pref.slot}` }), { TTL: 900, urgency: 'normal' }); sent++; delivered = true; }
            catch (error) { const status = typeof error === 'object' && error && 'statusCode' in error ? Number((error as { statusCode: unknown }).statusCode) : 0; if (status === 404 || status === 410) { await admin.from('web_push_subscriptions').delete().eq('id', subscription.id); removed++; } }
          }
          if (!delivered) await admin.from('water_reminder_deliveries').delete().eq('user_id', pref.user_id).eq('local_date', now.date).eq('slot_number', pref.slot);
        }
      }
      if (pref.telegram) {
        const claim = await admin.from('telegram_water_reminder_deliveries').insert({ user_id: pref.user_id, local_date: now.date, slot_number: pref.slot });
        if (claim.error) { if (claim.error.code !== '23505') throw new Error('water_telegram_claim_failed'); continue; }
        try {
          const alternateMl = pacing.suggestedMl === 250 ? 500 : 250;
          await telegramSend(chatByUser.get(pref.user_id)!, `<b>💧 Pausa para beber água</b>\n${message}`, { inline_keyboard: [[{ text: `+${pacing.suggestedMl} ml (sugerido)`, callback_data: `wa:${pacing.suggestedMl}` }, { text: `+${alternateMl} ml`, callback_data: `wa:${alternateMl}` }], [{ text: 'Ver progresso', callback_data: 'wa:refresh' }]] });
          sent++;
        } catch (error) {
          await admin.from('telegram_water_reminder_deliveries').delete().eq('user_id', pref.user_id).eq('local_date', now.date).eq('slot_number', pref.slot);
          console.error('telegram_water_reminder_failed', { error: error instanceof Error ? error.message : 'unknown' });
        }
      }
    }
    return Response.json({ sent, removed });
  } catch { return new Response('Water reminder delivery failed', { status: 500 }); }
});
