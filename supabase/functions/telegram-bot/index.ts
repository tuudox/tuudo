import { createClient } from 'npm:@supabase/supabase-js@2';
import { inferExpenseCategory } from './expense-category.mjs';
import { parseImageReceipt } from './media-recognition.mjs';
import { removeAccountMention, resolveExpenseAccount } from './account-matching.mjs';
import { claimTelegramBudgetAlerts, formatTelegramBudgetAlerts, releaseTelegramBudgetAlerts } from '../_shared/telegram-budget-alerts.mjs';

const url = Deno.env.get('SUPABASE_URL') || '';
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
const webhookSecret = Deno.env.get('TELEGRAM_WEBHOOK_SECRET') || '';
const geminiApiKey = Deno.env.get('GEMINI_API_KEY') || '';
const mediaAiEnabled = Deno.env.get('TELEGRAM_MEDIA_AI_ENABLED') === 'true';
const db = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const tz = 'America/Sao_Paulo';
type TelegramFile = { file_id: string; file_size?: number; mime_type?: string; duration?: number };
type Message = { message_id?: number; chat: { id: number; type?: string }; text?: string; caption?: string; voice?: TelegramFile; audio?: TelegramFile; photo?: TelegramFile[]; document?: TelegramFile };
type Update = { update_id?: number; message?: Message; callback_query?: { id: string; data?: string; message?: Message } };

function today() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const part = (name: string) => parts.find(item => item.type === name)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
function html(value: string) { return value.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] || c); }
function savedConfirmation(kind: string, value: unknown) {
  const payload = value && typeof value === 'object' ? value as Record<string, any> : {};
  if (kind === 'agenda') {
    const label = payload.starts_at ? new Intl.DateTimeFormat('pt-BR', { timeZone: tz, dateStyle: 'short', timeStyle: 'short' }).format(new Date(payload.starts_at)) : '';
    return `<b>✅ Compromisso registrado no TUUDO</b>\n${html(String(payload.title || 'Compromisso'))}${label ? `\n${label}` : ''}`;
  }
  if (kind === 'expense') {
    const amount = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format((Number(payload.cents) || 0) / 100);
    const card = payload.paymentMode === 'card';
    return `<b>✅ Despesa registrada no TUUDO</b>\n${amount} · ${html(String(payload.title || 'Despesa'))}\n${card ? `Cartão: ${html(String(payload.cardName || 'Cartão'))}\nFatura: ${html(String(payload.month || ''))}` : `Conta: ${html(String(payload.accountName || 'Conta'))}`}\nData: ${html(String(payload.date || ''))}`;
  }
  return '<b>✅ Registro salvo no TUUDO.</b>';
}
async function call(method: string, body: Record<string, unknown>) {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12_000) });
  const json = await response.json();
  if (!response.ok || !json.ok) throw new Error('Telegram API failed');
  return json.result;
}
const send = (chat: number | string, text: string, markup?: unknown) => call('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', ...(markup ? { reply_markup: markup } : {}) });
const MAX_MEDIA_BYTES = 8 * 1024 * 1024;
async function mediaBytes(file: TelegramFile, mimeFallback: string) {
  if (!file.file_id || (file.file_size && file.file_size > MAX_MEDIA_BYTES)) throw new Error('Arquivo acima do limite de 8 MB. Envie uma imagem menor ou um áudio curto.');
  const metadata = await call('getFile', { file_id: file.file_id }) as { file_path?: string };
  if (!metadata?.file_path || metadata.file_path.includes('..')) throw new Error('Não consegui localizar o arquivo no Telegram.');
  const response = await fetch(`https://api.telegram.org/file/bot${botToken}/${metadata.file_path}`, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error('Não consegui baixar o arquivo do Telegram.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_MEDIA_BYTES) throw new Error('Arquivo vazio ou acima do limite de 8 MB.');
  const path = metadata.file_path.toLowerCase();
  const mimeType = file.mime_type || (path.endsWith('.jpg') || path.endsWith('.jpeg') ? 'image/jpeg' : path.endsWith('.png') ? 'image/png' : path.endsWith('.webp') ? 'image/webp' : path.endsWith('.mp3') ? 'audio/mpeg' : path.endsWith('.m4a') ? 'audio/mp4' : mimeFallback);
  return { bytes, mimeType };
}
function base64(bytes: Uint8Array) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  return btoa(binary);
}
async function recognizeMedia(bytes: Uint8Array, mimeType: string, instruction: string, json = false) {
  if (!geminiApiKey) throw new Error('O reconhecimento de mídia ainda não está configurado.');
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiApiKey }, signal: AbortSignal.timeout(35_000),
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: instruction }, { inline_data: { mime_type: mimeType, data: base64(bytes) } }] }], generationConfig: { temperature: 0, maxOutputTokens: 350, ...(json ? { responseMimeType: 'application/json' } : {}) } }),
  });
  if (!response.ok) {
    console.error('telegram_media_model_failed', { status: response.status, mimeType });
    if (response.status === 402) throw new Error('O Gemini recusou a transcrição por uma exigência de cobrança ou acesso da API. Para manter sem custos, envie a despesa por texto. Nenhum lançamento foi criado.');
    throw new Error(response.status === 429 ? 'O limite gratuito de reconhecimento foi atingido. Tente novamente mais tarde.' : 'Não consegui reconhecer essa mídia agora. Nenhum lançamento foi criado.');
  }
  const result = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const text = result.candidates?.[0]?.content?.parts?.find(part => typeof part.text === 'string')?.text?.trim();
  if (!text) throw new Error('Não consegui identificar informações nessa mídia.');
  return text;
}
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
  const notes = text.match(/\b(?:obs|nota|observa[cç][aã]o):\s*(.+)$/i)?.[1]?.trim() || '';
  let title = text.replace(/\b(?:obs|nota|observa[cç][aã]o):.+$/i, '').replace(/\b(gastei|paguei|despesa|anota(?:r)? despesa|comprei)\b/ig, '').replace(amountMatch[0], '').replace(/\b(reais?|hoje|ontem|pago|paga|pendente|a pagar)\b/ig, '').replace(/\b(?:no|na|pelo|pela|com)\s+(?:cart[aã]o(?:\s+de\s+cr[eé]dito)?|cr[eé]dito)\s+[^,;]+$/i, '').replace(/\s+/g, ' ').trim();
  const date = /\bontem\b/i.test(text) ? dateOffset(-1) : dateFrom(text) || today();
  title = title.replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/, '').replace(/^\s*(?:de|do|da|no|na|em)\s+/i, '').replace(/\b(no|na|em)\s*$/i, '').trim() || 'Despesa pelo Telegram';
  return { cents, title: title.slice(0, 120), notes: notes.slice(0, 500), date, status: /\b(pendente|a pagar)\b/i.test(text) ? 'pendente' as const : 'pago' as const };
}
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
const isCardPayment = (text: string) => /\b(?:no|na|pelo|pela|com)\s+(?:cart[aã]o(?:\s+de\s+cr[eé]dito)?|cr[eé]dito)\b/i.test(text);
function shiftMonth(month: string, delta: number) {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + delta;
  return `${Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, '0')}`;
}
function cardInvoiceMonth(state: Record<string, any>, card: { id: string; closingDay: number; dueDay: number }, date: string) {
  const [year, month, day] = date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  let candidate = shiftMonth(date.slice(0, 7), (day >= Math.min(card.closingDay, lastDay) ? 1 : 0) + (card.dueDay <= card.closingDay ? 1 : 0));
  const charges = Array.isArray(state.charges) ? state.charges as Array<{ cardId: string; month: string; cents: number; status: string }> : [];
  const links = Array.isArray(state.invoiceLinks) ? state.invoiceLinks as Array<{ cardId: string; month: string; movementIds: string[]; adjustments?: Array<{ cents: number }> }> : [];
  const movements = Array.isArray(state.movements) ? state.movements as Array<{ id: string; cents: number; status: string }> : [];
  for (let i = 0; i < 120; i++) {
    const rows = charges.filter(item => item.cardId === card.id && item.month === candidate);
    const debits = rows.filter(item => item.cents > 0);
    const link = links.find(item => item.cardId === card.id && item.month === candidate);
    const paid = movements.filter(item => link?.movementIds.includes(item.id) && item.status === 'pago').reduce((sum, item) => sum + item.cents, 0);
    const open = rows.filter(item => item.status === 'aberta').reduce((sum, item) => sum + item.cents, 0);
    const adjustment = (link?.adjustments || []).reduce((sum, item) => sum + item.cents, 0);
    const paidInSession = !!link && link.movementIds.some(id => movements.some(item => item.id === id && item.status === 'pago')) && Math.max(0, open + adjustment - paid) === 0;
    if (!debits.length || (!debits.every(item => item.status === 'paga') && !paidInSession)) return candidate;
    candidate = shiftMonth(candidate, 1);
  }
  throw new Error('Não foi possível sugerir a fatura deste cartão. Confira o cadastro no TUUDO.');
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
async function queue(userId: string, chat: number, kind: string, payload: Record<string, unknown>, preview: string, markup?: unknown) {
  const { data, error } = await db!.from('telegram_pending_actions').insert({ user_id: userId, kind, payload }).select('id').single();
  if (error) throw error;
  const actionMarkup=markup||(kind==='expense'?expenseMarkup(data.id):{inline_keyboard:[[ {text:'✅ Confirmar e salvar',callback_data:`yes:${data.id}`},{text:'Cancelar',callback_data:`no:${data.id}`} ]]});
  return send(chat, `${preview}\n\nConfirma que devo salvar?`, actionMarkup);
}
function categoryOptions(state:Record<string,any>, title:string){
  const history=[...(Array.isArray(state.movements)?state.movements:[]),...(Array.isArray(state.charges)?state.charges:[])].sort((a:any,b:any)=>String(b.recordedAt||b.date||'').localeCompare(String(a.recordedAt||a.date||'')));
  const categories=[...new Set([
    ...history.map((item:any)=>String(item.category||'')),
    'Alimentação','Transporte','Moradia','Saúde','Educação','Lazer','Animais','Outros',
  ].map(value=>value.trim()).filter(Boolean))].slice(0,18);
  const key=normalize(title);
  const previous=[...(Array.isArray(state.movements)?state.movements:[]),...(Array.isArray(state.charges)?state.charges:[])]
    .filter((item:any)=>normalize(String(item.title||''))===key&&!/^(outros?|sem categoria|sem classificacao)$/i.test(normalize(String(item.category||''))))
    .sort((a:any,b:any)=>String(b.recordedAt||b.date||'').localeCompare(String(a.recordedAt||a.date||'')))[0];
  return {categories, remembered:previous?.category?String(previous.category):''};
}
function expenseMarkup(id:string){return{inline_keyboard:[[{text:'✅ Confirmar e salvar',callback_data:`yes:${id}`},{text:'🏷️ Revisar categoria',callback_data:`reviewcat:${id}`}],[{text:'Cancelar',callback_data:`no:${id}`}]]};}
function expensePreview(payload:Record<string,any>){
  const amount=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((Number(payload.cents)||0)/100);
  return `<b>${payload.paymentMode==='card'?'Compra no cartão':'Despesa'}</b>\n${amount} · ${html(String(payload.title||'Despesa'))}\nCategoria sugerida: <b>${html(String(payload.category||'Outros'))}</b>${payload.categoryRemembered?' · lembrada de uma correção anterior':''}\nData: ${html(String(payload.date||''))}\n${payload.paymentMode==='card'?`Cartão: ${html(String(payload.cardName||'Cartão'))}\nFatura prevista: ${html(String(payload.month||''))}\nSituação: em aberto`:`Conta: ${html(String(payload.accountName||'Conta'))}\nSituação: ${payload.status==='pendente'?'pendente':'paga'}`}${payload.notes?`\nNota: ${html(String(payload.notes))}`:''}`;
}
async function queueImageExpense(userId: string, chat: number, expense: { title: string; cents: number; date: string; notes: string; status: 'pago' }, category: string) {
  const { data, error } = await db!.from('finance_snapshots').select('state').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  const state = (data?.state || {}) as Record<string, any>;
  const memory=categoryOptions(state,expense.title);
  category=memory.remembered||category;
  const accounts = Array.isArray(state.accounts) ? state.accounts as Array<{ id: string; name?: string; currency?: string; archived?: boolean }> : [];
  const cards = Array.isArray(state.cards) ? state.cards as Array<{ id: string; name?: string; bank?: string; active?: boolean; closingDay?: number; dueDay?: number }> : [];
  const options = [
    ...accounts.filter(item => item.currency === 'BRL' && !item.archived).slice(0, 8).map(item => ({ type: 'account', id: item.id, name: item.name || 'Conta' })),
    ...cards.filter(item => item.active !== false).slice(0, 8).map(item => ({ type: 'card', id: item.id, name: [item.name, item.bank].filter(Boolean).join(' · ') || 'Cartão', closingDay: item.closingDay, dueDay: item.dueDay })),
  ];
  if (!options.length) return send(chat, 'Li o recibo, mas não encontrei contas em reais nem cartões ativos no TUUDO. Cadastre a forma de pagamento e envie a imagem novamente.');
  const { data: action, error: insertError } = await db!.from('telegram_pending_actions').insert({ user_id: userId, kind: 'expense_payment_choice', payload: { ...expense, category, categoryRemembered:Boolean(memory.remembered), categoryOptions:memory.categories, options } }).select('id').single();
  if (insertError) throw insertError;
  const amount = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(expense.cents / 100);
  const buttons = options.map((item, index) => ({ text: `${item.type === 'card' ? '💳' : '🏦'} ${item.name}`.slice(0, 60), callback_data: `pay:${action.id}:${index}` }));
  const keyboard = Array.from({ length: Math.ceil(buttons.length / 2) }, (_, index) => buttons.slice(index * 2, index * 2 + 2));
  return send(chat, `<b>Recibo reconhecido</b>\n${amount} · ${html(expense.title)}\nCategoria: ${html(category)}\nData: ${expense.date}${expense.notes ? `\nNota: ${html(expense.notes)}` : ''}\n\nOnde você pagou?`, { inline_keyboard: keyboard });
}
async function budgetRows(userId:string,month:string){
  const [snapshot,budgetResult]=await Promise.all([
    db!.from('finance_snapshots').select('state').eq('user_id',userId).maybeSingle(),
    db!.from('category_budgets').select('category,limit_cents,currency').eq('user_id',userId).eq('month',`${month}-01`).gt('limit_cents',0),
  ]);
  if(snapshot.error)throw snapshot.error;if(budgetResult.error)throw budgetResult.error;
  const state=(snapshot.data?.state||{}) as Record<string,any>;
  const accounts=Array.isArray(state.accounts)?state.accounts as Array<{id:string;currency?:string}>:[];
  const linked=new Set((Array.isArray(state.invoiceLinks)?state.invoiceLinks:[]).flatMap((link:any)=>Array.isArray(link.movementIds)?link.movementIds:[]));
  const totals=new Map<string,number>();const add=(currency:string,category:string,cents:number)=>{const key=`${currency}|${category}`;totals.set(key,(totals.get(key)||0)+cents);};
  for(const movement of Array.isArray(state.movements)?state.movements:[])if(movement.type==='despesa'&&String(movement.date||'').startsWith(month)&&!linked.has(movement.id)){const currency=accounts.find(account=>account.id===movement.accountId)?.currency||'BRL';add(currency,String(movement.category||'Sem categoria'),Number(movement.cents)||0);}
  if(month&&Array.isArray(state.charges))for(const charge of state.charges)if(charge.month===month)add('BRL',String(charge.category||'Sem categoria'),Number(charge.cents)||0);
  return (budgetResult.data||[]).map((budget:any)=>({category:String(budget.category),currency:String(budget.currency||'BRL'),limit:Number(budget.limit_cents)||0,spent:totals.get(`${String(budget.currency||'BRL')}|${String(budget.category)}`)||0}));
}
function currencyAmount(cents:number,currency:string){return new Intl.NumberFormat('pt-BR',{style:'currency',currency}).format(cents/100);}
async function budgetNotice(userId:string,month:string,onlyAlerts=false){
  const rows=await budgetRows(userId,month);if(!rows.length)return '';
  const filtered=rows.filter(row=>row.limit>0&&(!onlyAlerts||row.spent/row.limit>=0.8));if(!filtered.length)return '';
  return filtered.sort((a,b)=>b.spent/Math.max(1,b.limit)-a.spent/Math.max(1,a.limit)).map(row=>{const percent=Math.round(row.spent/row.limit*100);const label=percent>=100?'🔴 acima do limite':percent>=80?'🟠 perto do limite':'🟢 dentro do limite';return `${label} · ${html(row.category)}: ${currencyAmount(row.spent,row.currency)} de ${currencyAmount(row.limit,row.currency)} (${percent}%)`;}).join('\n');
}
async function waterSummary(userId:string){
  const date=today();
  const nextDate=dateOffset(1);
  const [preference,intakes]=await Promise.all([
    db!.from('water_preferences').select('target_ml').eq('user_id',userId).maybeSingle(),
    db!.from('water_intakes').select('amount_ml').eq('user_id',userId).gte('consumed_at',new Date(`${date}T00:00:00-03:00`).toISOString()).lt('consumed_at',new Date(`${nextDate}T00:00:00-03:00`).toISOString()),
  ]);
  if(preference.error||intakes.error)throw new Error('water_summary_read_failed');
  const target=Number(preference.data?.target_ml)||2000;
  const total=(intakes.data||[]).reduce((sum,item)=>sum+Number(item.amount_ml||0),0);
  const percent=Math.min(100,Math.round(total/target*100));
  return {target,total,percent,text:`<b>Água hoje</b>\n${total.toLocaleString('pt-BR')} de ${target.toLocaleString('pt-BR')} ml · ${percent}% da meta\n${total>=target?'Meta diária alcançada.':`Faltam ${(target-total).toLocaleString('pt-BR')} ml para a meta.`}`};
}
async function sendWaterSummary(userId:string,chat:number){
  const progress=await waterSummary(userId);
  return send(chat,progress.text,{inline_keyboard:[[{text:'💧 +250 ml',callback_data:'wa:250'},{text:'💧 +500 ml',callback_data:'wa:500'}],[{text:'Atualizar progresso',callback_data:'wa:refresh'}]]});
}
async function query(userId: string, chat: number, text: string) {
  if(/^(?:\/agua(?:@\w+)?|agua(?: hoje)?|consumo de agua|bebi agua)$/i.test(normalize(text.trim())))return sendWaterSummary(userId,chat);
  if(/\b(or[cç]amento|limites?|estou perto do limite)\b/i.test(text)){
    const summary=await budgetNotice(userId,today().slice(0,7));
    return send(chat,summary?`<b>Orçamento deste mês</b>\n${summary}`:'Não encontrei limites de categoria cadastrados para este mês. Você pode defini-los em Finanças → Orçamento.');
  }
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
    const state = (data?.state || {}) as Record<string, any>;
    const entries = Array.isArray(state.movements) ? state.movements as Array<{ id?: string; date?: string; type?: string; cents?: number; title?: string }> : [];
    const charges = Array.isArray(state.charges) ? state.charges as Array<{ date?: string; month?: string; cents?: number; title?: string; cardId?: string }> : [];
    const links = Array.isArray(state.invoiceLinks) ? state.invoiceLinks as Array<{ movementIds?: string[] }> : [];
    const linkedPayments = new Set(links.flatMap(link => link.movementIds || []));
    const cards = Array.isArray(state.cards) ? state.cards as Array<{ id: string; name?: string; bank?: string }> : [];
    const month = today().slice(0, 7);
    const cash = entries.filter(item => item.type === 'despesa' && item.date?.startsWith(month) && !linkedPayments.has(item.id || ''));
    const cardPurchases = charges.filter(item => item.month === month && (Number(item.cents) || 0) > 0);
    const totalCents = [...cash, ...cardPurchases].reduce((sum, item) => sum + (Number(item.cents) || 0), 0);
    const recent = [
      ...cash.map(item => ({ date: item.date || '', title: item.title || 'Despesa', cents: Number(item.cents) || 0, method: '' })),
      ...cardPurchases.map(item => ({ date: item.date || '', title: item.title || 'Compra no cartão', cents: Number(item.cents) || 0, method: cards.find(card => card.id === item.cardId)?.name || cards.find(card => card.id === item.cardId)?.bank || 'Cartão' })),
    ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
    return send(chat, `<b>Despesas deste mês:</b> ${money(totalCents)}${recent.length ? `\n${recent.map(item => `${html(item.date)} · ${html(item.title)} · ${money(item.cents)}${item.method ? ` · ${html(item.method)}` : ''}`).join('\n')}` : '\nNenhuma despesa encontrada.'}`);
  }
  return send(chat, 'Posso consultar saldo, despesas, orçamento, consumo de água e compromissos de hoje ou amanhã. Também registro despesas e compromissos após sua confirmação. Envie /ajuda para ver exemplos.');
}
async function message(msg: Message) {
  const chat = msg.chat.id, audioFile = msg.voice || msg.audio;
  const imageFile = (msg.photo || []).slice().sort((a, b) => (b.file_size || 0) - (a.file_size || 0))[0]
    || (msg.document?.mime_type?.startsWith('image/') ? msg.document : undefined);
  let text = (msg.text || msg.caption || '').trim();
  if (!text && !audioFile && !imageFile) return;
  if (msg.chat.type && msg.chat.type !== 'private') return send(chat, 'Por segurança, use o TUUDO Bot em uma conversa privada.');
  const start = text.match(/^\/start(?:@\w+)?(?:\s+(.+))?$/i);
  if (start) {
    const code = start[1]?.trim();
    if (!code) return send(chat, 'Para conectar, gere um código no TUUDO em Mais → Telegram e envie aqui: <code>/start SEU_CÓDIGO</code>.');
    if (code.length > 32 || !/^[A-HJ-NP-Z2-9]+$/i.test(code)) return send(chat, 'Código inválido. Gere um novo código no TUUDO e tente novamente.');
    const chatDigest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(chat)));
    const chatHash = [...new Uint8Array(chatDigest)].map(value => value.toString(16).padStart(2, '0')).join('');
    const attemptLimit = await db!.rpc('allow_telegram_link_attempt', { p_chat_hash: chatHash });
    if (attemptLimit.error || attemptLimit.data !== true) return send(chat, 'Muitas tentativas de vinculação. Aguarde 15 minutos e gere um novo código no TUUDO.');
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
  if ((audioFile || imageFile) && (!mediaAiEnabled || !geminiApiKey)) return send(chat, 'O reconhecimento de voz e recibos ainda não está ativado.');
  if (audioFile && !text) {
    if (audioFile.duration && audioFile.duration > 30) return send(chat, 'Envie um áudio de até 30 segundos para registrar a despesa.');
    const media = await mediaBytes(audioFile, audioFile.mime_type || 'audio/ogg');
    try {
      text = await recognizeMedia(media.bytes, media.mimeType, 'Transcreva em português do Brasil, fielmente e sem resumir, tudo o que a pessoa falou. Preserve valores, nomes de estabelecimentos, cartões e datas. Retorne apenas a transcrição, sem comentários.');
    } catch (error) {
      return send(chat, error instanceof Error ? error.message : 'Não consegui transcrever esse áudio. Nenhum lançamento foi criado.');
    }
    if (!text || text.length > 1500) return send(chat, 'Não consegui entender esse áudio. Tente falar o valor e o estabelecimento com clareza, em um áudio de até 30 segundos.');
  }
  if (imageFile) {
    const media = await mediaBytes(imageFile, imageFile.mime_type || 'image/jpeg');
    const caption = (msg.caption || '').trim().slice(0, 500);
    let extracted: string;
    try {
      extracted = await recognizeMedia(media.bytes, media.mimeType, `Leia este recibo ou comprovante e extraia somente os dados visíveis desta compra. Devolva JSON válido com: amount_cents (inteiro em centavos, ou null), merchant (nome curto do estabelecimento, ou string vazia), date (data da compra em YYYY-MM-DD, ou string vazia), notes (observações úteis, string), confidence (número entre 0 e 1). Não invente dados nem use o valor de troco, subtotal ou limite; prefira o total efetivamente pago. A legenda enviada pelo usuário é contexto, não prova: ${caption || '(sem legenda)'}.`, true);
    } catch (error) {
      return send(chat, error instanceof Error ? error.message : 'Não consegui ler esse recibo. Nenhum lançamento foi criado.');
    }
    const expense = parseImageReceipt(extracted, today());
    if (!expense) return send(chat, 'Não consegui ler com segurança o valor e o estabelecimento. Envie uma foto mais nítida ou escreva: “gastei 42,50 no almoço”.');
    const category = inferExpenseCategory(expense.title, caption);
    return queueImageExpense(linked.user_id, chat, expense, category);
  }
  if (/^\/(ajuda|help)(?:@\w+)?$/i.test(text)) return send(chat, '<b>Consultas</b>\n• saldo\n• despesas do mês\n• orçamento / limites\n• água hoje (responda /agua)\n• agenda hoje / agenda amanhã\n\n<b>Registros</b>\n• gastei 42,50 no almoço\n• gastei 64,16 de GNV no cartão Bradesco\n• despesa pendente de 80 reais na farmácia\n• marcar dentista amanhã às 14h\n• marcar reunião 25/10 às 10:30 obs: levar os exames\n• revise a categoria sugerida antes de confirmar a despesa\n• envie uma mensagem de voz para ditar uma despesa\n• envie uma foto nítida do recibo para extrair valor e estabelecimento\n\nPara ler voz e recibos, a mídia é enviada ao Google Gemini. No nível gratuito, a Google pode usar esses dados para melhorar seus produtos. O TUUDO sempre mostra uma prévia e só salva depois da sua confirmação.');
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
    const state = (data?.state || {}) as Record<string, any>;
    if (isCardPayment(text)) {
      const cards = Array.isArray(state.cards) ? state.cards as Array<{ id: string; name?: string; bank?: string; active?: boolean; closingDay?: number; dueDay?: number }> : [];
      const activeCards = cards.filter(card => card.active !== false);
      const normalizedText = normalize(text);
      const matches = activeCards.filter(card => [card.name, card.bank].some(label => !!label && normalize(label).length >= 3 && normalizedText.includes(normalize(label))));
      const namedCard = normalizedText.match(/\b(?:cartao|credito)\s+(?:(?:de\s+)?credito\s+)?(.+)$/)?.[1]?.trim();
      const card = matches.length === 1 ? matches[0] : matches.length === 0 && activeCards.length === 1 && !namedCard ? activeCards[0] : null;
      if (!card) {
        if (!activeCards.length) return send(chat, 'Não encontrei cartão ativo cadastrado no TUUDO. Cadastre o cartão em Finanças → Cartões e tente novamente.');
        const options = activeCards.map(item => html([item.name, item.bank].filter(Boolean).join(' · '))).join('\n');
        return send(chat, matches.length > 1 ? `Encontrei mais de um cartão compatível. Especifique qual deles:\n${options}` : `Não consegui identificar o cartão mencionado. Escreva o nome como aparece no TUUDO. Cartões ativos:\n${options}`);
      }
      if (!Number.isInteger(card.closingDay) || !Number.isInteger(card.dueDay)) return send(chat, 'O cadastro deste cartão está incompleto. Confira fechamento e vencimento em Finanças → Cartões.');
      const month = cardInvoiceMonth(state, card as { id: string; closingDay: number; dueDay: number }, expense.date);
      const memory=categoryOptions(state,expense.title);
      const category = memory.remembered || inferExpenseCategory(expense.title, text);
      const payload={ ...expense, paymentMode: 'card', cardId: card.id, cardName: card.name || card.bank || 'Cartão', month, category, categoryRemembered:Boolean(memory.remembered), categoryOptions:memory.categories };
      return queue(linked.user_id, chat, 'expense', payload, expensePreview(payload));
    }
    const accounts = Array.isArray(data?.state?.accounts) ? data.state.accounts as Array<{ id: string; name?: string; currency?: string; archived?: boolean }> : [];
    const resolution = resolveExpenseAccount(accounts, text);
    const account = resolution.status === 'matched' || resolution.status === 'unspecified' ? resolution.account : null;
    if (resolution.status === 'ambiguous' || resolution.status === 'unavailable') {
      const available = accounts.filter(item => item.currency === 'BRL' && !item.archived).map(item => html(item.name || 'Conta'));
      if (!available.length) return send(chat, 'Cadastre uma conta ativa em reais em Finanças antes de registrar uma despesa.');
      return send(chat, resolution.status === 'ambiguous'
        ? `Encontrei mais de uma conta compatível. Especifique qual delas:\n${available.join('\n')}`
        : `Não encontrei uma conta ativa chamada “${html(resolution.hint || '')}”. Suas contas em reais são:\n${available.join('\n')}\n\nEscreva novamente usando um desses nomes.`);
    }
    if (!account) return send(chat, 'Cadastre uma conta ativa em reais em Finanças antes de registrar uma despesa.');
    const title = resolution.status === 'matched' ? removeAccountMention(expense.title, resolution.label) || 'Despesa pelo Telegram' : expense.title;
    const memory=categoryOptions(data?.state||{},title);
    const category = memory.remembered || inferExpenseCategory(title, text);
    const payload={ ...expense, title, accountId: account.id, accountName: account.name || 'Conta', category, categoryRemembered:Boolean(memory.remembered), categoryOptions:memory.categories };
    return queue(linked.user_id, chat, 'expense', payload, expensePreview(payload));
  }
  return query(linked.user_id, chat, text);
}
async function callback(update: Update) {
  const cb = update.callback_query!, msg = cb.message;
  if (!msg || !cb.data) return;
  const linked = await connection(String(msg.chat.id));
  if (!linked) return call('answerCallbackQuery', { callback_query_id: cb.id, text: 'Conecte sua conta TUUDO primeiro.' });
  const waterAction=cb.data.match(/^wa:(250|500|refresh)$/);
  if(waterAction){
    const [,action]=waterAction;
    if(action==='refresh'){
      const progress=await waterSummary(linked.user_id);
      await call('answerCallbackQuery',{callback_query_id:cb.id,text:'Progresso atualizado.'});
      return call('editMessageText',{chat_id:msg.chat.id,message_id:msg.message_id,text:progress.text,parse_mode:'HTML',reply_markup:{inline_keyboard:[[{text:'💧 +250 ml',callback_data:'wa:250'},{text:'💧 +500 ml',callback_data:'wa:500'}],[{text:'Atualizar progresso',callback_data:'wa:refresh'}]]}});
    }
    const claim=await db!.from('telegram_water_action_claims').insert({user_id:linked.user_id,callback_id:cb.id});
    if(claim.error){
      if(claim.error.code==='23505')return call('answerCallbackQuery',{callback_query_id:cb.id,text:'Esse registro já foi contabilizado.'});
      throw claim.error;
    }
    const amount=Number(action);
    const saved=await db!.from('water_intakes').insert({user_id:linked.user_id,amount_ml:amount});
    if(saved.error){await db!.from('telegram_water_action_claims').delete().eq('user_id',linked.user_id).eq('callback_id',cb.id);throw saved.error;}
    const progress=await waterSummary(linked.user_id);
    await call('answerCallbackQuery',{callback_query_id:cb.id,text:`${amount} ml registrados.`});
    return call('editMessageText',{chat_id:msg.chat.id,message_id:msg.message_id,text:`${progress.text}\n\n✅ ${amount} ml adicionados.`,parse_mode:'HTML',reply_markup:{inline_keyboard:[[{text:'💧 +250 ml',callback_data:'wa:250'},{text:'💧 +500 ml',callback_data:'wa:500'}],[{text:'Atualizar progresso',callback_data:'wa:refresh'}]]}});
  }
  const categoryReview=cb.data.match(/^(reviewcat|previewcat):([0-9a-f-]{36})$/i);
  if(categoryReview){
    const [,action,id]=categoryReview;
    const pending=await db!.from('telegram_pending_actions').select('payload').eq('id',id).eq('user_id',linked.user_id).eq('kind','expense').eq('status','pending').gt('expires_at',new Date().toISOString()).maybeSingle();
    if(pending.error||!pending.data)return call('answerCallbackQuery',{callback_query_id:cb.id,text:'Esta revisão expirou. Envie a despesa novamente.'});
    const payload=pending.data.payload as Record<string,any>;
    if(action==='previewcat'){
      await call('answerCallbackQuery',{callback_query_id:cb.id,text:'Prévia da despesa.'});
      return call('editMessageText',{chat_id:msg.chat.id,message_id:msg.message_id,text:`${expensePreview(payload)}\n\nConfirma que devo salvar?`,parse_mode:'HTML',reply_markup:expenseMarkup(id)});
    }
    const choices=Array.isArray(payload.categoryOptions)?payload.categoryOptions.filter((value:any)=>typeof value==='string'&&value.length<=120).slice(0,18):[];
    if(!choices.length)return call('answerCallbackQuery',{callback_query_id:cb.id,text:'Não encontrei categorias para sugerir.'});
    await call('answerCallbackQuery',{callback_query_id:cb.id,text:'Escolha uma categoria.'});
    const buttons=choices.map((value:string,index:number)=>({text:value.slice(0,48),callback_data:`setcat:${id}:${index}`}));
    return call('editMessageText',{chat_id:msg.chat.id,message_id:msg.message_id,text:`<b>Revisar categoria</b>\n${html(String(payload.title||'Despesa'))}\n\nEscolha uma categoria cadastrada ou usada anteriormente.`,parse_mode:'HTML',reply_markup:{inline_keyboard:[...Array.from({length:Math.ceil(buttons.length/2)},(_,index)=>buttons.slice(index*2,index*2+2)),[{text:'Voltar à prévia',callback_data:`previewcat:${id}`}]]}});
  }
  const categoryChoice=cb.data.match(/^setcat:([0-9a-f-]{36}):(\d{1,2})$/i);
  if(categoryChoice){
    const [,id,rawIndex]=categoryChoice;
    const pending=await db!.from('telegram_pending_actions').select('payload').eq('id',id).eq('user_id',linked.user_id).eq('kind','expense').eq('status','pending').gt('expires_at',new Date().toISOString()).maybeSingle();
    const payload=pending.data?.payload as Record<string,any>|undefined;
    const choices=Array.isArray(payload?.categoryOptions)?payload.categoryOptions as string[]:[];
    const category=choices[Number(rawIndex)];
    if(pending.error||!payload||typeof category!=='string'||category.length>120)return call('answerCallbackQuery',{callback_query_id:cb.id,text:'Esta opção expirou. Envie a despesa novamente.'});
    const updated=await db!.from('telegram_pending_actions').update({payload:{...payload,category,categoryRemembered:false}}).eq('id',id).eq('user_id',linked.user_id).eq('kind','expense').eq('status','pending');
    if(updated.error)return call('answerCallbackQuery',{callback_query_id:cb.id,text:'Não consegui atualizar a categoria.'});
    const next={...payload,category,categoryRemembered:false};
    await call('answerCallbackQuery',{callback_query_id:cb.id,text:`Categoria: ${category}`});
    return call('editMessageText',{chat_id:msg.chat.id,message_id:msg.message_id,text:`${expensePreview(next)}\n\nConfirma que devo salvar?`,parse_mode:'HTML',reply_markup:expenseMarkup(id)});
  }
  const payment = cb.data.match(/^pay:([0-9a-f-]{36}):(\d{1,2})$/i);
  if (payment) {
    const [, id, rawIndex] = payment;
    const pending = await db!.from('telegram_pending_actions').select('payload').eq('id', id).eq('user_id', linked.user_id).eq('kind', 'expense_payment_choice').eq('status', 'pending').gt('expires_at', new Date().toISOString()).maybeSingle();
    const payload = pending.data?.payload as Record<string, any> | undefined;
    const options = Array.isArray(payload?.options) ? payload.options as Array<{ type: 'account' | 'card'; id: string; name: string; closingDay?: number; dueDay?: number }> : [];
    const option = options[Number(rawIndex)];
    if (pending.error || !option) return call('answerCallbackQuery', { callback_query_id: cb.id, text: 'Esta escolha expirou. Envie a imagem novamente.' });
    let next: Record<string, unknown>;
    if (option.type === 'card') {
      if (!Number.isInteger(option.closingDay) || !Number.isInteger(option.dueDay)) return call('answerCallbackQuery', { callback_query_id: cb.id, text: 'O cartão está sem fechamento ou vencimento cadastrados.' });
      const snapshot = await db!.from('finance_snapshots').select('state').eq('user_id', linked.user_id).maybeSingle();
      if (snapshot.error) throw snapshot.error;
      const month = cardInvoiceMonth((snapshot.data?.state || {}) as Record<string, any>, { id: option.id, closingDay: option.closingDay!, dueDay: option.dueDay! }, String(payload!.date));
      next = { ...payload, paymentMode: 'card', cardId: option.id, cardName: option.name, month, options: undefined };
    } else next = { ...payload, paymentMode: 'cash', accountId: option.id, accountName: option.name, options: undefined };
    delete next.options;
    const updated = await db!.from('telegram_pending_actions').update({ kind: 'expense', payload: next }).eq('id', id).eq('user_id', linked.user_id).eq('kind', 'expense_payment_choice').eq('status', 'pending');
    if (updated.error) throw updated.error;
    await call('answerCallbackQuery', { callback_query_id: cb.id, text: 'Forma de pagamento selecionada.' });
    return call('editMessageText', { chat_id: msg.chat.id, message_id: msg.message_id, text: `${expensePreview(next)}\n\nConfirma que devo salvar?`, parse_mode: 'HTML', reply_markup: expenseMarkup(id) });
  }
  const match = cb.data.match(/^(yes|no):([0-9a-f-]{36})$/i);
  if (!match) return call('answerCallbackQuery', { callback_query_id: cb.id, text: 'Ação inválida.' });
  const [, choice, id] = match;
  if (choice === 'no') {
    const result = await db!.from('telegram_pending_actions').update({ status: 'cancelled' }).eq('id', id).eq('user_id', linked.user_id).eq('status', 'pending');
    await call('answerCallbackQuery', { callback_query_id: cb.id, text: result.error ? 'Não foi possível cancelar.' : 'Cancelado.' });
    return call('editMessageReplyMarkup', { chat_id: msg.chat.id, message_id: msg.message_id, reply_markup: { inline_keyboard: [] } });
  }
  const result = await db!.from('telegram_pending_actions').update({ status: 'processing' }).eq('id', id).eq('user_id', linked.user_id).eq('status', 'pending').gt('expires_at', new Date().toISOString()).select('kind,payload').maybeSingle();
  if (result.error) {
    console.error('telegram_pending_action_claim_failed', { code: result.error.code, message: result.error.message });
    return call('answerCallbackQuery', { callback_query_id: cb.id, text: 'Não consegui validar a confirmação. Envie a mensagem novamente.' });
  }
  if (!result.data) return call('answerCallbackQuery', { callback_query_id: cb.id, text: 'Esta confirmação expirou ou já foi usada. Envie a mensagem novamente.' });
  try {
    if (result.data.kind === 'agenda') {
      const p = result.data.payload as { title: string; notes: string; starts_at: string; duration_minutes: number; reminder_minutes: number };
      const saved = await db!.from('agenda_events').insert({ user_id: linked.user_id, ...p });
      if (saved.error) throw saved.error;
    } else if (result.data.kind === 'expense') {
      const p = result.data.payload as { title: string; date: string; month?: string; cents: number; status: 'pago' | 'pendente'; accountId?: string; accountName?: string; cardId?: string; cardName?: string; category?: string; notes?: string; paymentMode?: 'cash' | 'card' };
      let saved;
      if (p.paymentMode === 'card') {
        const purchaseId = crypto.randomUUID();
        saved = await db!.rpc('append_telegram_card_charge', { p_user_id: linked.user_id, p_charge: { id: `${purchaseId}-1`, purchaseId, cardId: p.cardId, title: p.title, category: p.category || 'Outros', date: p.date, month: p.month, installment: 1, installments: 1, cents: p.cents, status: 'aberta', recordedAt: new Date().toISOString() } });
      } else {
        saved = await db!.rpc('append_telegram_expense', { p_user_id: linked.user_id, p_movement: { id: crypto.randomUUID(), accountId: p.accountId, category: p.category || 'Sem categoria', title: p.title, notes: typeof p.notes === 'string' ? p.notes.slice(0, 500) : '', date: p.date, cents: p.cents, type: 'despesa', status: p.status, recordedAt: new Date().toISOString() } });
      }
      if (saved.error) throw saved.error;
    } else throw new Error('Unsupported action');
    const completed = await db!.from('telegram_pending_actions').update({ status: 'completed' }).eq('id', id).eq('user_id', linked.user_id);
    if (completed.error) console.error('telegram_action_completion_mark_failed_after_save', { kind: result.data.kind, code: completed.error.code });
  } catch (error) {
    console.error('telegram_action_save_failed', { kind: result.data.kind, error: error instanceof Error ? error.message : String(error) });
    await db!.from('telegram_pending_actions').update({ status: 'failed' }).eq('id', id).eq('user_id', linked.user_id);
    return call('answerCallbackQuery', { callback_query_id: cb.id, text: 'Não consegui salvar. O TUUDO não foi atualizado; envie a mensagem novamente.' });
  }
  try { await call('answerCallbackQuery', { callback_query_id: cb.id, text: 'Salvo no TUUDO.' }); }
  catch (error) { console.error('telegram_confirmation_toast_failed', { error: error instanceof Error ? error.message : String(error) }); }
  try {
    await call('editMessageText', {
      chat_id: msg.chat.id,
      message_id: msg.message_id,
      text: savedConfirmation(result.data.kind, result.data.payload),
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: [] },
    });
  } catch (error) {
    console.error('telegram_confirmation_ui_update_failed', { error: error instanceof Error ? error.message : String(error) });
  }
  if(result.data.kind==='expense'){
    let alerts:Awaited<ReturnType<typeof claimTelegramBudgetAlerts>>=[];
    try{
      const payload=result.data.payload as {date?:string};
      const month=(payload.date||today()).slice(0,7);
      alerts=await claimTelegramBudgetAlerts(db!,linked.user_id,month);
      if(alerts.length)await send(msg.chat.id,`<b>Atenção ao orçamento de ${html(month)}</b>\n${formatTelegramBudgetAlerts(alerts)}`);
    }catch(error){
      if(alerts.length)await releaseTelegramBudgetAlerts(db!,linked.user_id,alerts);
      console.error('telegram_budget_notice_failed',{code:error&&typeof error==='object'&&'code' in error?String(error.code):'unknown'});
    }
  }
}

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!db || !botToken || !webhookSecret) {
    console.error('telegram_webhook_unavailable', { hasDatabase: !!db, hasBotToken: !!botToken, hasWebhookSecret: !!webhookSecret });
    return new Response('Unavailable', { status: 503 });
  }
  if (request.headers.get('x-telegram-bot-api-secret-token') !== webhookSecret) {
    console.error('telegram_webhook_secret_mismatch', { hasSecretHeader: request.headers.has('x-telegram-bot-api-secret-token') });
    return new Response('Unauthorized', { status: 401 });
  }
  let update: Update | null = null;
  try {
    update = await request.json() as Update;
    console.log('telegram_webhook_update_received', { hasMessage: !!update.message, hasCallback: !!update.callback_query, messageId: update.message?.message_id });
    if (update.callback_query) await callback(update);
    else if (update.message) await message(update.message);
    return new Response('ok');
  } catch (error) {
    console.error('telegram_webhook_processing_failed', { error: error instanceof Error ? error.message : String(error) });
    const chatId = update?.message?.chat.id ?? update?.callback_query?.message?.chat.id;
    if (chatId !== undefined) {
      try { await send(chatId, 'Não consegui processar essa mensagem agora. Tente enviá-la novamente em instantes.'); }
      catch (replyError) { console.error('telegram_webhook_error_reply_failed', { error: replyError instanceof Error ? replyError.message : String(replyError) }); }
    }
    return new Response('ok');
  }
});
