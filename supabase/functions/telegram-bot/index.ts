import { createClient } from 'npm:@supabase/supabase-js@2';

const url = Deno.env.get('SUPABASE_URL') || '';
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
const webhookSecret = Deno.env.get('TELEGRAM_WEBHOOK_SECRET') || '';
const db = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const tz = 'America/Sao_Paulo';
type Message = { message_id?: number; chat: { id: number; type?: string }; text?: string };
type Update = { message?: Message; callback_query?: { id: string; data?: string; message?: Message } };

function today() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const part = (name: string) => parts.find(item => item.type === name)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
function html(value: string) { return value.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] || c); }
async function call(method: string, body: Record<string, unknown>) {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const json = await response.json();
  if (!response.ok || !json.ok) throw new Error('Telegram API failed');
  return json.result;
}
const send = (chat: number | string, text: string, markup?: unknown) => call('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', ...(markup ? { reply_markup: markup } : {}) });
const dateOffset = (offset: number) => { const date = new Date(`${today()}T12:00:00-03:00`); date.setDate(date.getDate() + offset); return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date); };
function dateFrom(text: string) {
  if (/\bdepois de amanhã\b/i.test(text)) return dateOffset(2);
  if (/\bamanh[ãa]\b/i.test(text)) return dateOffset(1);
  const date = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (date) return `${date[3] ? (date[3].length === 2 ? `20${date[3]}` : date[3]) : today().slice(0, 4)}-${String(Number(date[2])).padStart(2, '0')}-${String(Number(date[1])).padStart(2, '0')}`;
  if (/\bhoje\b/i.test(text)) return today();
  return '';
}
function expenseFrom(text: string) {
  if (!/\b(gastei|paguei|despesa|anota(?:r)? despesa|comprei)\b/i.test(text)) return null;
  const amountMatch = text.match(/(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:,\d{1,2})?)(?:\s*reais?)?/i);
  if (!amountMatch) return { error: 'Não encontrei o valor. Exemplo: “gastei 42,50 no almoço”.' };
  const cents = Math.round(Number(amountMatch[1].replace(/\./g, '').replace(',', '.')) * 100);
  if (!Number.isSafeInteger(cents) || cents < 1 || cents > 100_000_000) return { error: 'O valor precisa ser positivo e menor que R$ 1.000.000,00.' };
  let title = text.replace(/\b(gastei|paguei|despesa|anota(?:r)? despesa|comprei)\b/ig, '').replace(amountMatch[0], '').replace(/\b(reais?|hoje|ontem|pago|paga|pendente|a pagar)\b/ig, '').replace(/\s+/g, ' ').trim();
  const date = /\bontem\b/i.test(text) ? dateOffset(-1) : dateFrom(text) || today();
  title = title.replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/, '').replace(/\b(no|na|em)\s*$/i, '').trim() || 'Despesa pelo Telegram';
  const notes = text.match(/\b(?:obs|nota|observa[cç][aã]o):\s*(.+)$/i)?.[1]?.trim() || '';
  if (notes) title = title.replace(/\b(?:obs|nota|observa[cç][aã]o):.+$/i, '').trim();
  return { cents, title: title.slice(0, 120), notes: notes.slice(0, 500), date, status: /\b(pendente|a pagar)\b/i.test(text) ? 'pendente' as const : 'pago' as const };
}
function agendaFrom(text: string) {
  if (!/\b(agendar|marcar|compromisso|reuni[aã]o|consulta|evento)\b/i.test(text)) return null;
  const date = dateFrom(text), time = text.match(/\b(?:às?\s*)?(\d{1,2})(?:h|:(\d{2}))\b/i);
  if (!date || !time) return { error: 'Para marcar, preciso da data e do horário. Exemplo: “marcar dentista amanhã às 14h”.' };
  const hour = Number(time[1]), minute = Number(time[2] || 0);
  if (hour > 23 || minute > 59) return { error: 'Horário inválido. Tente “às 14:30”.' };
  const noteMatch = text.match(/\b(?:obs|nota|observa[cç][aã]o):\s*(.+)$/i);
  const notes = noteMatch?.[1]?.trim() || '';
  const title = text.replace(/\b(?:obs|nota|observa[cç][aã]o):.+$/i, '').replace(/\b(agendar|marcar|compromisso|reuni[aã]o|consulta|evento)\b/ig, '').replace(/\b(hoje|amanh[ãa]|depois de amanhã|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\b/ig, '').replace(/\b(?:às?\s*)?\d{1,2}(?:h|:\d{2})\b/ig, '').replace(/\s+/g, ' ').trim();
  if (!title) return { error: 'Qual é o compromisso? Exemplo: “marcar dentista amanhã às 14h”.' };
  return { title: title.slice(0, 120), notes: notes.slice(0, 500), starts_at: `${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00-03:00`, duration_minutes: 60, reminder_minutes: 15 };
}
async function connection(chat: string) {
  const { data, error } = await db!.from('telegram_connections').select('user_id').eq('chat_id', chat).maybeSingle();
  if (error) throw error;
  return data;
}
async function queue(userId: string, chat: number, kind: string, payload: Record<string, unknown>, preview: string) {
  const { data, error } = await db!.from('telegram_pending_actions').insert({ user_id: userId, kind, payload }).select('id').single();
  if (error) throw error;
  return send(chat, `${preview}\n\nConfirma que devo salvar?`, { inline_keyboard: [[{ text: '✅ Confirmar e salvar', callback_data: `yes:${data.id}` }, { text: 'Cancelar', callback_data: `no:${data.id}` }]] });
}
async function query(userId: string, chat: number, text: string) {
  if (/\b(saldo|quanto tenho|meu dinheiro)\b/i.test(text)) {
    const { data, error } = await db!.from('finance_snapshots').select('state').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    const accounts = Array.isArray(data?.state?.accounts) ? data.state.accounts as Array<{ name?: string; currency?: string; balance?: number; archived?: boolean }> : [];
    const active = accounts.filter(account => account.currency === 'BRL' && !account.archived);
    if (!active.length) return send(chat, 'Não encontrei contas em reais cadastradas em Finanças.');
    const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
    return send(chat, `Saldo das contas em reais: <b>${money(active.reduce((sum, account) => sum + (Number(account.balance) || 0), 0))}</b>\n${active.map(account => `${html(account.name || 'Conta')}: ${money(Number(account.balance) || 0)}`).join('\n')}`);
  }
  if (/\b(agenda|compromissos?|hoje)\b/i.test(text)) {
    const day = /\bamanh[ãa]\b/i.test(text) ? dateOffset(1) : today();
    const { data, error } = await db!.from('agenda_events').select('title,starts_at,notes').eq('user_id', userId).gte('starts_at', new Date(`${day}T00:00:00-03:00`).toISOString()).lte('starts_at', new Date(`${day}T23:59:59-03:00`).toISOString()).order('starts_at').limit(20);
    if (error) throw error;
    if (!data?.length) return send(chat, `Sem compromissos do TUUDO para ${day === today() ? 'hoje' : 'amanhã'}.`);
    const lines = data.map(item => `${new Intl.DateTimeFormat('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(new Date(item.starts_at))} · ${html(item.title)}${item.notes ? ` — ${html(item.notes)}` : ''}`);
    return send(chat, `<b>Agenda ${day === today() ? 'de hoje' : 'de amanhã'}</b>\n${lines.join('\n')}`);
  }
  if (/\b(despesas?|gastei|gastos?)\b/i.test(text)) {
    const { data, error } = await db!.from('finance_snapshots').select('state').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    const entries = Array.isArray(data?.state?.movements) ? data.state.movements as Array<{ date?: string; type?: string; cents?: number; title?: string }> : [];
    const month = today().slice(0, 7), expenses = entries.filter(item => item.type === 'despesa' && item.date?.startsWith(month));
    const total = expenses.reduce((sum, item) => sum + (Number(item.cents) || 0), 0) / 100;
    const recent = expenses.sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 5);
    return send(chat, `<b>Despesas deste mês:</b> ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(total)}${recent.length ? `\n${recent.map(item => `${html(item.date || '')} · ${html(item.title || 'Despesa')} · ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format((Number(item.cents) || 0) / 100)}`).join('\n')}` : '\nNenhuma despesa encontrada.'}`);
  }
  return send(chat, 'Posso consultar saldo, despesas do mês e compromissos de hoje ou amanhã. Também registro despesas e compromissos após sua confirmação. Envie /ajuda para ver exemplos.');
}
async function message(msg: Message) {
  const chat = msg.chat.id, text = (msg.text || '').trim();
  if (!text) return;
  if (msg.chat.type && msg.chat.type !== 'private') return send(chat, 'Por segurança, use o TUUDO Bot em uma conversa privada.');
  const start = text.match(/^\/start(?:@\w+)?(?:\s+(.+))?$/i);
  if (start) {
    const code = start[1]?.trim();
    if (!code) return send(chat, 'Para conectar, gere um código no TUUDO em Mais → Telegram e envie aqui: <code>/start SEU_CÓDIGO</code>.');
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code.toUpperCase()));
    const hash = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
    const found = await db!.from('telegram_link_codes').select('user_id,expires_at,used_at').eq('code_hash', hash).maybeSingle();
    if (found.error || !found.data || found.data.used_at || Date.parse(found.data.expires_at) < Date.now()) return send(chat, 'Código expirado ou já usado. Gere outro no TUUDO e tente novamente.');
    const claimed = await db!.from('telegram_link_codes').update({ used_at: new Date().toISOString() }).eq('code_hash', hash).is('used_at', null).select('user_id').maybeSingle();
    if (claimed.error || !claimed.data) return send(chat, 'Não consegui validar o código. Gere outro no TUUDO.');
    const saved = await db!.from('telegram_connections').upsert({ user_id: claimed.data.user_id, chat_id: String(chat), linked_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (saved.error) return send(chat, 'Este Telegram já está vinculado a outra conta. Desconecte a conta anterior antes de continuar.');
    return send(chat, 'Sua conta TUUDO foi conectada. Envie /ajuda para conhecer as consultas e os exemplos.');
  }
  const linked = await connection(String(chat));
  if (!linked) return send(chat, 'Sua conta ainda não está conectada. No TUUDO, abra Mais → Telegram e gere um código de vinculação.');
  if (/^\/(ajuda|help)(?:@\w+)?$/i.test(text)) return send(chat, '<b>Consultas</b>\n• saldo\n• despesas do mês\n• agenda hoje / agenda amanhã\n\n<b>Registros</b>\n• gastei 42,50 no almoço\n• despesa pendente de 80 reais na farmácia\n• marcar dentista amanhã às 14h\n• marcar reunião 25/10 às 10:30 obs: levar os exames\n\nMostro uma prévia e só salvo depois que você confirmar.');
  if (/^\/sair(?:@\w+)?$/i.test(text)) {
    const result = await db!.from('telegram_connections').delete().eq('user_id', linked.user_id).eq('chat_id', String(chat));
    return send(chat, result.error ? 'Não consegui desconectar agora.' : 'Telegram desconectado da sua conta TUUDO.');
  }
  const appointment = agendaFrom(text);
  if (appointment && 'error' in appointment) return send(chat, appointment.error);
  if (appointment) {
    const label = new Intl.DateTimeFormat('pt-BR', { timeZone: tz, dateStyle: 'short', timeStyle: 'short' }).format(new Date(appointment.starts_at));
    return queue(linked.user_id, chat, 'agenda', appointment, `<b>Compromisso</b>\n${html(appointment.title)}\n${label}${appointment.notes ? `\nNota: ${html(appointment.notes)}` : ''}\nDuração: 60 min · lembrete: 15 min antes`);
  }
  const expense = expenseFrom(text);
  if (expense && 'error' in expense) return send(chat, expense.error);
  if (expense) {
    const { data, error } = await db!.from('finance_snapshots').select('state').eq('user_id', linked.user_id).maybeSingle();
    if (error) throw error;
    const accounts = Array.isArray(data?.state?.accounts) ? data.state.accounts as Array<{ id: string; name?: string; currency?: string; archived?: boolean }> : [];
    const account = accounts.find(item => item.currency === 'BRL' && !item.archived);
    if (!account) return send(chat, 'Cadastre uma conta ativa em reais em Finanças antes de registrar uma despesa.');
    const amount = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(expense.cents / 100);
    return queue(linked.user_id, chat, 'expense', { ...expense, accountId: account.id, accountName: account.name || 'Conta', category: 'Sem categoria' }, `<b>Despesa</b>\n${amount} · ${html(expense.title)}\nData: ${expense.date}\nConta: ${html(account.name || 'Conta')}\nSituação: ${expense.status === 'pago' ? 'paga' : 'pendente'}${expense.notes ? `\nNota: ${html(expense.notes)}` : ''}`);
  }
  return query(linked.user_id, chat, text);
}
async function callback(update: Update) {
  const cb = update.callback_query!, msg = cb.message;
  if (!msg || !cb.data) return;
  const linked = await connection(String(msg.chat.id));
  if (!linked) return call('answerCallbackQuery', { callback_query_id: cb.id, text: 'Conecte sua conta TUUDO primeiro.' });
  const match = cb.data.match(/^(yes|no):([0-9a-f-]{36})$/i);
  if (!match) return call('answerCallbackQuery', { callback_query_id: cb.id, text: 'Ação inválida.' });
  const [, choice, id] = match;
  if (choice === 'no') {
    const result = await db!.from('telegram_pending_actions').update({ status: 'cancelled' }).eq('id', id).eq('user_id', linked.user_id).eq('status', 'pending');
    await call('answerCallbackQuery', { callback_query_id: cb.id, text: result.error ? 'Não foi possível cancelar.' : 'Cancelado.' });
    return call('editMessageReplyMarkup', { chat_id: msg.chat.id, message_id: msg.message_id, reply_markup: { inline_keyboard: [] } });
  }
  const result = await db!.from('telegram_pending_actions').update({ status: 'processing' }).eq('id', id).eq('user_id', linked.user_id).eq('status', 'pending').gt('expires_at', new Date().toISOString()).select('kind,payload').maybeSingle();
  if (result.error || !result.data) return call('answerCallbackQuery', { callback_query_id: cb.id, text: 'Ação expirada ou já processada.' });
  try {
    if (result.data.kind === 'agenda') {
      const p = result.data.payload as { title: string; notes: string; starts_at: string; duration_minutes: number; reminder_minutes: number };
      const saved = await db!.from('agenda_events').insert({ user_id: linked.user_id, ...p });
      if (saved.error) throw saved.error;
    } else if (result.data.kind === 'expense') {
      const p = result.data.payload as { title: string; date: string; cents: number; status: 'pago' | 'pendente'; accountId: string; category: string };
      const movement = { id: crypto.randomUUID(), accountId: p.accountId, category: p.category || 'Sem categoria', title: p.title, notes: typeof p.notes === 'string' ? p.notes.slice(0, 500) : '', date: p.date, cents: p.cents, type: 'despesa', status: p.status, recordedAt: new Date().toISOString() };
      const saved = await db!.rpc('append_telegram_expense', { p_user_id: linked.user_id, p_movement: movement });
      if (saved.error) throw saved.error;
    } else throw new Error('Unsupported action');
    await db!.from('telegram_pending_actions').update({ status: 'completed' }).eq('id', id).eq('user_id', linked.user_id);
    await call('answerCallbackQuery', { callback_query_id: cb.id, text: 'Salvo no TUUDO.' });
    return call('editMessageReplyMarkup', { chat_id: msg.chat.id, message_id: msg.message_id, reply_markup: { inline_keyboard: [] } });
  } catch {
    await db!.from('telegram_pending_actions').update({ status: 'failed' }).eq('id', id).eq('user_id', linked.user_id);
    return call('answerCallbackQuery', { callback_query_id: cb.id, text: 'Falha ao salvar. Confira seus dados no TUUDO.' });
  }
}

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!db || !botToken || !webhookSecret) return new Response('Unavailable', { status: 503 });
  if (request.headers.get('x-telegram-bot-api-secret-token') !== webhookSecret) return new Response('Unauthorized', { status: 401 });
  try {
    const update = await request.json() as Update;
    if (update.callback_query) await callback(update);
    else if (update.message) await message(update.message);
    return new Response('ok');
  } catch { return new Response('Webhook processing failed', { status: 500 }); }
});
