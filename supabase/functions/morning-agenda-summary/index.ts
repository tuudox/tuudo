import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildFinanceDueAlerts, formatDueDateStatus } from '../_shared/finance-due-alerts.mjs';
import { formatOpenTasks } from './format-open-tasks.mjs';
import { claimTelegramBudgetAlerts, formatTelegramBudgetAlerts, releaseTelegramBudgetAlerts } from '../_shared/telegram-budget-alerts.mjs';

const url = Deno.env.get('SUPABASE_URL') || '';
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
const googleClientId = Deno.env.get('GOOGLE_CLIENT_ID') || '';
const googleClientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET') || '';
const encryptionKey = Deno.env.get('GOOGLE_TOKEN_ENCRYPTION_KEY') || '';
const zone = 'America/Sao_Paulo';
const admin = url && serviceKey ? createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;

type GoogleConnection = { user_id: string; encrypted_refresh_token: string; encrypted_access_token: string; access_expires_at: string };
type CalendarEvent = { summary?: string; status?: string; start?: { date?: string; dateTime?: string }; end?: { date?: string; dateTime?: string }; location?: string; attendees?: { self?: boolean; responseStatus?: string }[] };

function localDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => parts.find(item => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
function dateParts(value: string) { return value.split('-').map(Number); }
function dayBounds(date: string) {
  const [year, month, day] = dateParts(date);
  const make = (y: number, m: number, d: number) => {
    const target = Date.UTC(y, m - 1, d);
    let instant = target;
    for (let i = 0; i < 3; i++) {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(instant));
      const n = (type: string) => Number(parts.find(part => part.type === type)?.value || 0);
      instant = target - (Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')) - instant);
    }
    return new Date(instant).toISOString();
  };
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return { min: make(year, month, day), max: make(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate()) };
}
function decode64(value: string) { return Uint8Array.from(atob(value), char => char.charCodeAt(0)); }
async function decrypt(value: string, userId: string) {
  if (!encryptionKey) throw new Error('google_calendar_not_configured');
  const [version, iv, ciphertext] = value.split('.');
  if (version !== 'v1' || !iv || !ciphertext) throw new Error('invalid_google_token');
  const raw = decode64(encryptionKey);
  if (raw.length !== 32) throw new Error('invalid_google_encryption_key');
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode64(iv), additionalData: new TextEncoder().encode(`tuudo-google-calendar:${userId}`) }, key, decode64(ciphertext));
  return new TextDecoder().decode(plaintext);
}
function encode64(value: Uint8Array) { let binary = ''; for (const byte of value) binary += String.fromCharCode(byte); return btoa(binary); }
async function encrypt(value: string, userId: string) {
  const raw = decode64(encryptionKey);
  if (raw.length !== 32) throw new Error('invalid_google_encryption_key');
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(`tuudo-google-calendar:${userId}`) }, key, new TextEncoder().encode(value));
  return `v1.${encode64(iv)}.${encode64(new Uint8Array(encrypted))}`;
}
async function accessToken(connection: GoogleConnection) {
  if (Date.parse(connection.access_expires_at) > Date.now() + 60_000) return decrypt(connection.encrypted_access_token, connection.user_id);
  if (!googleClientId || !googleClientSecret) throw new Error('google_refresh_not_configured');
  const refreshToken = await decrypt(connection.encrypted_refresh_token, connection.user_id);
  const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: googleClientId, client_secret: googleClientSecret, refresh_token: refreshToken, grant_type: 'refresh_token' }), signal: AbortSignal.timeout(15_000) });
  const tokens = await response.json().catch(() => ({})) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };
  if (!response.ok || !tokens.access_token) throw new Error(tokens.error === 'invalid_grant' ? 'google_reconnect_required' : 'google_refresh_failed');
  const expiresAt = new Date(Date.now() + Math.max(60, Number(tokens.expires_in) || 3600) * 1000).toISOString();
  const { error } = await admin!.from('google_calendar_connections').update({ encrypted_access_token: await encrypt(tokens.access_token, connection.user_id), ...(tokens.refresh_token ? { encrypted_refresh_token: await encrypt(tokens.refresh_token, connection.user_id) } : {}), access_expires_at: expiresAt, updated_at: new Date().toISOString() }).eq('user_id', connection.user_id);
  if (error) throw new Error('google_token_save_failed');
  return tokens.access_token;
}
async function googleEvents(connection: GoogleConnection, date: string) {
  const token = await accessToken(connection);
  const calendarsResponse = await fetch('https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=250&showHidden=false&showDeleted=false&fields=items(id,summary),nextPageToken', { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
  if (!calendarsResponse.ok) throw new Error(`google_calendar_list_${calendarsResponse.status}`);
  const calendars = await calendarsResponse.json() as { items?: { id: string; summary?: string }[]; nextPageToken?: string };
  const bounds = dayBounds(date);
  const results = await Promise.all((calendars.items || []).filter(item => item.id).map(async calendar => {
    const params = new URLSearchParams({ timeMin: bounds.min, timeMax: bounds.max, timeZone: zone, singleEvents: 'true', orderBy: 'startTime', showDeleted: 'false', maxResults: '250', fields: 'items(id,summary,status,start,end,location,attendees(self,responseStatus)),nextPageToken' });
    const events: CalendarEvent[] = [];
    let pageToken = '';
    for (let page = 0; page < 20; page++) {
      if (pageToken) params.set('pageToken', pageToken);
      const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar.id)}/events?${params}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error(`google_events_${response.status}`);
      const data = await response.json() as { items?: CalendarEvent[]; nextPageToken?: string };
      events.push(...(data.items || []));
      pageToken = data.nextPageToken || '';
      if (!pageToken) break;
      if (page === 19) throw new Error('google_events_too_many');
    }
    return events.filter(event => event.status !== 'cancelled' && !event.attendees?.some(attendee => attendee.self && attendee.responseStatus === 'declined')).map(event => ({ ...event, summary: event.summary || 'Compromisso sem título', calendarName: calendar.summary || 'Google Agenda' }));
  }));
  return results.flat().sort((a, b) => String(a.start?.dateTime || a.start?.date || '').localeCompare(String(b.start?.dateTime || b.start?.date || '')));
}
function eventTime(event: CalendarEvent) {
  const value = event.start?.dateTime;
  if (!value) return 'Dia inteiro';
  return new Intl.DateTimeFormat('pt-BR', { timeZone: zone, hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}
function escapeHtml(value: string) { return value.replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char] || char); }
async function send(chatId: string, text: string, replyMarkup?: unknown) {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', ...(replyMarkup ? { reply_markup: replyMarkup } : {}), disable_web_page_preview: true }), signal: AbortSignal.timeout(15_000) });
  const result = await response.json().catch(() => ({})) as { ok?: boolean };
  if (!response.ok || !result.ok) throw new Error(`telegram_send_${response.status}`);
}

const focusNames: Record<string, string> = { chest: 'Peito', back: 'Costas', shoulders: 'Ombros', arms: 'Braços', legs: 'Pernas', glutes: 'Glúteos', core: 'Abdômen e core' };
function workoutSuggestion(state: Record<string, any> | null, now: Date) {
  const days = Array.isArray(state?.days) ? state!.days.filter((day: any) => Array.isArray(day.exercises) && day.exercises.length > 0) : [];
  if (!days.length || state?.cardioOnly) return null;
  const sessions = Array.isArray(state?.sessions) ? state!.sessions : [];
  const active = sessions.find((session: any) => !session.finishedAt);
  if (active) return { title: String(active.title || 'Treino'), exerciseCount: Array.isArray(active.exercises) ? active.exercises.length : 0, focus: '', ready: true, waitingHours: 0, active: true };
  const lastFocus = new Map<string, number>();
  const lastUsed = new Map<number, number>();
  for (const session of sessions) {
    for (const set of Array.isArray(session.sets) ? session.sets : []) {
      if (set.kind === 'warmup') continue;
      const focus = session.exercises?.[set.exerciseIndex]?.focus;
      const completed = Date.parse(set.completedAt);
      if (focus && Number.isFinite(completed)) lastFocus.set(focus, Math.max(lastFocus.get(focus) || 0, completed));
    }
    if (session.finishedAt && session.sets?.some((set: any) => set.kind !== 'warmup')) {
      const finished = Date.parse(session.finishedAt);
      if (!Number.isFinite(finished)) continue;
      const matched = days.filter((day: any) => day.title === session.title);
      for (const day of matched.length ? matched : days.filter((item: any) => item.weekday === session.weekday)) lastUsed.set(day.weekday, Math.max(lastUsed.get(day.weekday) || 0, finished));
    }
  }
  const ranked = days.map((day: any) => {
    const groups = [...new Set((day.exercises || []).map((exercise: any) => exercise.focus).filter(Boolean))] as string[];
    const measured = groups.map(focus => ({ focus, hours: lastFocus.has(focus) ? Math.max(0, (now.getTime() - lastFocus.get(focus)!) / 3_600_000) : undefined })).filter(item => item.hours !== undefined) as Array<{ focus: string; hours: number }>;
    const least = measured.sort((a, b) => a.hours - b.hours)[0];
    const score = least?.hours ?? Number.POSITIVE_INFINITY;
    const ready = groups.every(focus => !lastFocus.has(focus) || now.getTime() - lastFocus.get(focus)! >= 48 * 3_600_000);
    return { day, groups, score, ready, lastUsedAt: lastUsed.get(day.weekday) || 0 };
  });
  const ready = ranked.filter(item => item.ready).sort((a, b) => b.score - a.score || a.lastUsedAt - b.lastUsedAt)[0];
  const choice = ready || ranked.slice().sort((a, b) => a.lastUsedAt - b.lastUsedAt || b.score - a.score)[0];
  if (!choice) return null;
  const waiting = Math.max(0, ...choice.groups.map(focus => lastFocus.has(focus) ? 48 - (now.getTime() - lastFocus.get(focus)!) / 3_600_000 : 0));
  return { title: String(choice.day.title || 'Treino'), exerciseCount: choice.day.exercises.length, focus: [...new Set(choice.day.exercises.map((exercise: any) => focusNames[exercise.focus] || '').filter(Boolean))].join(' · '), ready: choice.ready, waitingHours: Math.ceil(waiting), active: false };
}

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!admin || !botToken) return new Response('Unavailable', { status: 503 });
  const authorization = request.headers.get('Authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return new Response('Unauthorized', { status: 401 });
  const cronAuth = await admin.rpc('verify_push_cron_token', { candidate: token });
  const cronAuthorized = !cronAuth.error && cronAuth.data === true;
  let body: { action?: unknown; date?: unknown } = {};
  try { body = await request.json() as typeof body; } catch { /* Scheduled call may omit a body. */ }
  let requestedUserId = '';
  if (!cronAuthorized) {
    const { data: { user }, error: userError } = await admin.auth.getUser(token);
    if (userError || !user || body.action !== 'retry') return new Response('Unauthorized', { status: 401 });
    requestedUserId = user.id;
  }
  let requestedDate = '';
  if (typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date) && new Date(`${body.date}T12:00:00Z`).toISOString().slice(0, 10) === body.date) requestedDate = body.date;
  if (requestedUserId) {
    if (!requestedDate) return Response.json({ error: 'invalid_date' }, { status: 400 });
    const previous = await admin.from('morning_agenda_summary_deliveries').select('status').eq('user_id', requestedUserId).eq('summary_date', requestedDate).maybeSingle();
    if (previous.error || previous.data?.status !== 'failed') return Response.json({ error: 'delivery_not_retryable' }, { status: 409 });
  }
  const date = requestedDate || localDate();
  let connectionQuery = admin.from('telegram_connections').select('user_id,chat_id');
  if (requestedUserId) connectionQuery = connectionQuery.eq('user_id', requestedUserId);
  const connections = await connectionQuery;
  if (connections.error) return new Response('Telegram connection read failed', { status: 500 });
  const preferencesResult = await admin.from('telegram_morning_preferences').select('user_id,enabled,weekdays,delivery_hour,delivery_minute');
  if (preferencesResult.error) return new Response('Telegram reminder preferences read failed', { status: 500 });
  const preferences = new Map((preferencesResult.data || []).map(row => [row.user_id, row]));
  const scheduleParts = new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const part = (type: string) => scheduleParts.find(item => item.type === type)?.value || '';
  const weekday = ({ Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 } as Record<string, number>)[part('weekday')];
  const currentHour = Number(part('hour'));
  const currentMinute = Number(part('minute'));
  const dueConnections = (connections.data || []).filter(connection => {
    const preference = preferences.get(connection.user_id);
    if (preference?.enabled === false) return false;
    const days = preference?.weekdays || [0, 1, 2, 3, 4, 5, 6];
    const hour = preference?.delivery_hour ?? 7;
    const minute = preference?.delivery_minute ?? 0;
    return requestedDate || (days.includes(weekday) && currentHour === hour && currentMinute >= minute && currentMinute < minute + 15);
  });
  if (!dueConnections.length) return Response.json({ sent: 0, date, reason: 'outside_user_schedule' });
  const dueUserIds = dueConnections.map(connection => connection.user_id);
  const [eventsResult, googleResult, financeResult, financePreferencesResult, trainingResult, waterPreferencesResult, telegramWaterResult, waterIntakesResult] = await Promise.all([
    admin.from('agenda_events').select('user_id,title,starts_at,notes').in('user_id', dueUserIds).gte('starts_at', dayBounds(date).min).lt('starts_at', dayBounds(date).max).order('starts_at').limit(1000),
    admin.from('google_calendar_connections').select('user_id,encrypted_refresh_token,encrypted_access_token,access_expires_at').in('user_id', dueUserIds),
    admin.from('finance_snapshots').select('user_id,state').in('user_id', dueUserIds),
    admin.from('finance_notification_preferences').select('user_id,days_ahead,excluded_account_ids,excluded_card_ids').in('user_id', dueUserIds),
    admin.from('training_plans').select('user_id,state').in('user_id', dueUserIds),
    admin.from('water_preferences').select('user_id,target_ml').in('user_id', dueUserIds),
    admin.from('telegram_water_preferences').select('user_id,enabled').in('user_id', dueUserIds),
    admin.from('water_intakes').select('user_id,amount_ml,consumed_at').in('user_id', dueUserIds).gte('consumed_at', dayBounds(date).min).lt('consumed_at', dayBounds(date).max),
  ]);
  if (eventsResult.error || googleResult.error || financeResult.error || financePreferencesResult.error || trainingResult.error || waterPreferencesResult.error || telegramWaterResult.error || waterIntakesResult.error) return new Response('Agenda or finance data read failed', { status: 500 });
  const taskResults = await Promise.all(dueConnections.map(async connection => ({
    userId: connection.user_id,
    result: await admin!.from('tasks').select('title').eq('user_id', connection.user_id).eq('done', false).order('created_at').limit(1000),
  })));
  if (taskResults.some(({ result }) => result.error)) return new Response('Open task data read failed', { status: 500 });
  const tasksByUser = new Map(taskResults.map(({ userId, result }) => [userId, result.data || []]));
  const eventsByUser = new Map<string, { title: string; starts_at: string; notes: string }[]>();
  for (const event of eventsResult.data || []) eventsByUser.set(event.user_id, [...(eventsByUser.get(event.user_id) || []), event]);
  const googleByUser = new Map((googleResult.data || []).map(row => [row.user_id, row as GoogleConnection]));
  const financeByUser = new Map((financeResult.data || []).map(row => [row.user_id, row.state]));
  const financePreferencesByUser = new Map((financePreferencesResult.data || []).map(row => [row.user_id, row as { days_ahead: number; excluded_account_ids: string[]; excluded_card_ids: string[] }]));
  const trainingByUser = new Map((trainingResult.data || []).map(row => [row.user_id, row.state as Record<string, any>]));
  const waterTargetByUser = new Map((waterPreferencesResult.data || []).map(row => [row.user_id, row.target_ml]));
  const telegramWaterUsers = new Set((telegramWaterResult.data || []).filter(row => row.enabled).map(row => row.user_id));
  const waterTotalByUser = new Map<string, number>();
  for (const row of waterIntakesResult.data || []) waterTotalByUser.set(row.user_id, (waterTotalByUser.get(row.user_id) || 0) + Number(row.amount_ml || 0));
  let sent = 0;
  for (const connection of dueConnections) {
    const tasks = tasksByUser.get(connection.user_id) || [];
    const personalEvents = eventsByUser.get(connection.user_id) || [];
    const financeAlerts = buildFinanceDueAlerts(financeByUser.get(connection.user_id), financePreferencesByUser.get(connection.user_id) || { days_ahead: 14, excluded_account_ids: [], excluded_card_ids: [] }, date);
    const workout = workoutSuggestion(trainingByUser.get(connection.user_id) || null, new Date());
    const waterTarget = Number(waterTargetByUser.get(connection.user_id)) || 2000;
    const waterTotal = waterTotalByUser.get(connection.user_id) || 0;
    const waterEnabled = telegramWaterUsers.has(connection.user_id);
    const googleConnection = googleByUser.get(connection.user_id);
    let remoteEvents: (CalendarEvent & { calendarName?: string })[] = [];
    let googleUnavailable = false;
    if (googleConnection) {
      try { remoteEvents = await googleEvents(googleConnection, date); }
      catch (error) { googleUnavailable = true; console.error('morning_summary_google_failed', { user_id: connection.user_id, error: error instanceof Error ? error.message : 'unknown' }); }
    }
    let budgetNotices: Awaited<ReturnType<typeof claimTelegramBudgetAlerts>> = [];
    try { budgetNotices = await claimTelegramBudgetAlerts(admin, connection.user_id, date.slice(0, 7)); }
    catch (error) { console.error('morning_summary_budget_check_failed', { user_id: connection.user_id, error: error instanceof Error ? error.message : 'unknown' }); }
    if (!tasks.length && !personalEvents.length && !remoteEvents.length && !financeAlerts.length && !budgetNotices.length && !workout && !waterEnabled) continue;
    const claim = await admin.rpc('claim_morning_agenda_summary', { p_user_id: connection.user_id, p_summary_date: date });
    if (claim.error || claim.data !== true) { if (budgetNotices.length) await releaseTelegramBudgetAlerts(admin, connection.user_id, budgetNotices); continue; }
    try {
      const dayLabel = new Intl.DateTimeFormat('pt-BR', { timeZone: zone, weekday: 'long', day: '2-digit', month: 'long' }).format(new Date(`${date}T12:00:00-03:00`));
      const lines = [`<b>☀️ Seu dia · ${escapeHtml(dayLabel)}</b>`];
      if (tasks.length) lines.push('', ...formatOpenTasks(tasks));
      if (personalEvents.length || remoteEvents.length) {
        lines.push('', '<b>Agenda</b>');
        for (const event of personalEvents) lines.push(`• ${new Intl.DateTimeFormat('pt-BR', { timeZone: zone, hour: '2-digit', minute: '2-digit' }).format(new Date(event.starts_at))} · ${escapeHtml(event.title)}${event.notes ? ` — ${escapeHtml(event.notes)}` : ''} <i>(TUUDO)</i>`);
        for (const event of remoteEvents) lines.push(`• ${eventTime(event)} · ${escapeHtml(event.summary || 'Compromisso sem título')} <i>(${escapeHtml(event.calendarName || 'Google Agenda')})</i>${event.location ? ` — ${escapeHtml(event.location)}` : ''}`);
      }
      if (financeAlerts.length) {
        lines.push('', `<b>Contas e faturas (${financeAlerts.length})</b>`);
        for (const alert of financeAlerts.slice(0, 15)) {
          const amount = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: alert.currency }).format(alert.cents / 100);
          lines.push(`• ${escapeHtml(alert.description)} · ${amount} · ${formatDueDateStatus(alert.daysUntilDue)}`);
        }
        if (financeAlerts.length > 15) lines.push(`<i>Mais ${financeAlerts.length - 15} vencimento(s) próximo(s).</i>`);
      }
      if (budgetNotices.length) lines.push('', `<b>Atenção aos limites de orçamento</b>\n${formatTelegramBudgetAlerts(budgetNotices)}`);
      if (workout) lines.push('', `<b>${workout.active ? 'Treino em andamento' : 'Treino sugerido'}</b>\n${escapeHtml(workout.title)}${workout.active ? ' · retome de onde parou' : ` · ${workout.exerciseCount} exercícios${workout.focus ? ` · ${escapeHtml(workout.focus)}` : ''}${workout.ready ? '' : `\nAlguns grupos principais ainda estão na referência de descanso de 48h; essa sugestão é apenas para planejamento.`}`}`);
      if (waterEnabled) lines.push('', `<b>Água hoje</b>\n${waterTotal.toLocaleString('pt-BR')} de ${waterTarget.toLocaleString('pt-BR')} ml · ${Math.min(100, Math.round(waterTotal / Math.max(1, waterTarget) * 100))}% da meta`);
      if (googleUnavailable) lines.push('', '<i>Não consegui atualizar o Google Agenda agora. Confira a conexão no TUUDO.</i>');
      const keyboard = waterEnabled ? { inline_keyboard: [[{ text: '+250 ml', callback_data: 'wa:250' }, { text: '+500 ml', callback_data: 'wa:500' }], [{ text: 'Atualizar progresso da água', callback_data: 'wa:refresh' }]] } : undefined;
      await send(connection.chat_id, lines.join('\n').slice(0, 3900), keyboard);
      const finish = await admin.rpc('finish_morning_agenda_summary', { p_user_id: connection.user_id, p_summary_date: date, p_status: 'sent', p_error_code: '' });
      if (finish.error) throw new Error('summary_status_update_failed');
      sent++;
    } catch (error) {
      console.error('morning_summary_send_failed', { user_id: connection.user_id, error: error instanceof Error ? error.message : 'unknown' });
      if (budgetNotices.length) await releaseTelegramBudgetAlerts(admin, connection.user_id, budgetNotices);
      await admin.rpc('finish_morning_agenda_summary', { p_user_id: connection.user_id, p_summary_date: date, p_status: 'failed', p_error_code: error instanceof Error ? error.message : 'unknown' });
    }
  }
  return Response.json({ sent, date });
});
