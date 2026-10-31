import { createClient } from 'npm:@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
const admin = supabaseUrl && serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const zone = 'America/Sao_Paulo';
const trustedDomains = ['bcb.gov.br', 'cvm.gov.br', 'b3.com.br', 'gov.br', 'agenciabrasil.ebc.com.br', 'valor.globo.com', 'infomoney.com.br', 'exame.com', 'estadao.com.br', 'folha.uol.com.br', 'reuters.com', 'bloomberglinea.com.br', 'moneytimes.com.br', 'investnews.com.br'];
const categories = ['Ações brasileiras', 'FIIs', 'Juros (Selic/CDI)', 'Resultados corporativos', 'Regulação'];
type Article = { title: string; description: string; url: string; domain: string; publishedAt: string; category: string; fact: string; impact: string; interpretation: string };
type GdeltArticle = { title?: string; url?: string; seendate?: string; domain?: string; language?: string; sourcecountry?: string };

function allowedOrigin(origin: string) {
  if (!origin) return true;
  try {
    const url = new URL(origin);
    if (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)) return true;
    return url.protocol === 'https:' && (url.hostname === 'tuudo-tuudox.vercel.app' || url.hostname === 'tuudo.vercel.app' || url.hostname === 'tuudo-krd90h6n2-tuudox.vercel.app' || /^tuudo-[a-z0-9-]+-tuudox\.vercel\.app$/.test(url.hostname));
  } catch { return false; }
}
function respond(body: unknown, status = 200, origin = '') {
  const headers = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' });
  if (origin) { headers.set('Access-Control-Allow-Origin', origin); headers.set('Vary', 'Origin'); }
  headers.set('Access-Control-Allow-Headers', 'authorization, apikey, content-type, x-client-info, x-requested-with');
  headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  return new Response(JSON.stringify(body), { status, headers });
}

function localDate(value = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(value);
  const part = (type: string) => parts.find(item => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
function addDays(date: string, amount: number) { const result = new Date(`${date}T12:00:00Z`); result.setUTCDate(result.getUTCDate() + amount); return result.toISOString().slice(0, 10); }
function previousWeek(today = localDate()) {
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const currentMonday = addDays(today, -(weekday === 0 ? 6 : weekday - 1));
  const start = addDays(currentMonday, -7);
  return { start, end: addDays(currentMonday, -1) };
}
function compactDate(date: string, end = false) { return new Date(`${date}T${end ? '23:59:59' : '00:00:00'}-03:00`).toISOString().replace(/[-:TZ.]/g, '').slice(0, 14); }
function htmlEscape(value: string) { return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] || char); }
function decodeEntities(value: string) {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (match, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower === 'amp') return '&'; if (lower === 'quot') return '"'; if (lower === 'apos') return "'"; if (lower === 'lt') return '<'; if (lower === 'gt') return '>'; if (lower === 'nbsp') return ' ';
    const number = lower.startsWith('#x') ? Number.parseInt(lower.slice(2), 16) : Number.parseInt(lower.slice(1), 10);
    return Number.isFinite(number) && number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : match;
  });
}
function plainText(value: string, max: number) { return decodeEntities(value.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, ' ').replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, max); }
function allowedUrl(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && value.length <= 2048 && trustedDomains.some(domain => host === domain || host.endsWith(`.${domain}`)) ? url : null;
  } catch { return null; }
}
function categoryFor(value: string) {
  const text = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/\b(sel ic|selic|copom|cdi|juros basicos|taxa de juros)\b/.test(text)) return 'Juros (Selic/CDI)';
  if (/\b(cvm|regulament|regulacao|regra|resolucao|tribut|imposto|lei|norma)\b/.test(text)) return 'Regulação';
  if (/\b(fii|fiis|fundos imobiliarios|fundo imobiliario|fundo de papel|fundo de tijolo)\b/.test(text)) return 'FIIs';
  if (/\b(balancos?|resultados?|lucros?|prejuizos?|receitas?|ebitda|dividendos?|proventos?|companhias?|empresas?)\b/.test(text)) return 'Resultados corporativos';
  if (/\b(acao|acoes|ibovespa|ibov|b3|bolsa de valores)\b/.test(text)) return 'Ações brasileiras';
  return '';
}
function articleMetadata(html: string) {
  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map(match => match[0]);
  const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1] || '';
  const metaValue = (names: string[]) => {
    for (const tag of metas) if (names.includes((attr(tag, 'property') || attr(tag, 'name')).toLowerCase())) { const value = attr(tag, 'content'); if (value) return decodeEntities(value).trim(); }
    return '';
  };
  let publishedAt = metaValue(['article:published_time', 'datepublished', 'date', 'parsely-pub-date', 'pubdate']);
  const description = metaValue(['og:description', 'description', 'twitter:description']);
  let title = metaValue(['og:title', 'twitter:title']);
  if (!title) title = plainText(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '', 260);
  if (!publishedAt) {
    const time = html.match(/<time\b[^>]*\bdatetime\s*=\s*["']([^"']+)["']/i)?.[1];
    if (time && Number.isFinite(Date.parse(time))) publishedAt = time;
  }
  if (!publishedAt) {
    for (const match of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)) {
      if (match[1].length > 250_000) continue;
      try {
        const roots = JSON.parse(match[1]);
        const stack = Array.isArray(roots) ? [...roots] : [roots];
        let scanned = 0;
        while (stack.length && scanned++ < 500) {
          const item = stack.pop();
          if (!item || typeof item !== 'object') continue;
          if (typeof item.datePublished === 'string') { publishedAt = item.datePublished; if (!title && typeof item.headline === 'string') title = item.headline; break; }
          stack.push(...Object.values(item));
        }
      } catch { /* Malformed structured data is ignored. */ }
      if (publishedAt) break;
    }
  }
  return { title: plainText(title, 260), description: plainText(description, 560), publishedAt: Number.isFinite(Date.parse(publishedAt)) ? new Date(publishedAt).toISOString() : '' };
}
async function limitedHtml(response: Response, maxBytes: number) {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = []; let size = 0;
  while (size < maxBytes) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    const chunk = value.subarray(0, Math.min(value.length, maxBytes - size));
    chunks.push(chunk); size += chunk.length;
    if (chunk.length < value.length || size >= maxBytes) { void reader.cancel(); break; }
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return new TextDecoder().decode(bytes);
}
async function mapLimited<T, R>(items: T[], concurrency: number, map: (item: T) => Promise<R>): Promise<R[]> {
  const result = new Array<R>(items.length); let index = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) { const current = index++; if (current >= items.length) return; result[current] = await map(items[current]); }
  }));
  return result;
}
function withinWeek(iso: string, period: { start: string; end: string }) {
  const date = localDate(new Date(iso));
  return date >= period.start && date <= period.end;
}
function categoryExplanation(category: string) {
  if (category === 'Juros (Selic/CDI)') return { impact: 'Pode mudar o retorno relativo da renda fixa pós-fixada e as taxas usadas para avaliar ações e FIIs; o efeito depende das expectativas já refletidas nos preços.', interpretation: 'A direção e a intensidade desse efeito são interpretação, não garantia de retorno.' };
  if (category === 'FIIs') return { impact: 'Pode afetar renda distribuída, ocupação, valor dos imóveis ou risco de crédito do fundo; a relevância depende dos números e da continuidade do evento.', interpretation: 'Uma notícia isolada não permite projetar dividendos nem valorização futura.' };
  if (category === 'Resultados corporativos') return { impact: 'Pode alterar a avaliação de geração de caixa, dívida e capacidade de distribuir proventos da empresa no longo prazo.', interpretation: 'O resultado passado e a reação do mercado não garantem desempenho futuro.' };
  if (category === 'Regulação') return { impact: 'Uma mudança de regra pode afetar custos, tributação, governança ou funcionamento de ativos e mercados.', interpretation: 'O efeito patrimonial depende do texto final, da implementação e de quais investimentos são atingidos.' };
  return { impact: 'Pode afetar a percepção de risco, as condições de financiamento ou o valor atribuído às empresas brasileiras.', interpretation: 'A relação com o preço e o efeito no longo prazo são incertos e não constituem previsão.' };
}
function parseSeenDate(value: string) { const match = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/); return match ? `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}Z` : ''; }
async function getArticle(item: GdeltArticle, period: { start: string; end: string }): Promise<Article | null> {
  const candidateUrl = allowedUrl(String(item.url || ''));
  const title = plainText(String(item.title || ''), 260);
  if (!candidateUrl || !title || categoryFor(title) === '') return null;
  try {
    const response = await fetch(candidateUrl, { headers: { accept: 'text/html,application/xhtml+xml', 'user-agent': 'TUUDO-Weekly-Investment-Brief/1.0 (article metadata verification)' }, redirect: 'follow', signal: AbortSignal.timeout(7500) });
    const finalUrl = allowedUrl(response.url);
    const candidateDomain = trustedDomains.find(domain => candidateUrl.hostname === domain || candidateUrl.hostname.endsWith(`.${domain}`));
    const finalDomain = finalUrl && trustedDomains.find(domain => finalUrl.hostname === domain || finalUrl.hostname.endsWith(`.${domain}`));
    if (!response.ok || !finalUrl || candidateDomain !== finalDomain || !(response.headers.get('content-type') || '').toLowerCase().includes('text/html')) return null;
    const html = await limitedHtml(response, 1_500_000);
    const meta = articleMetadata(html);
    const publishedAt = meta.publishedAt || parseSeenDate(String(item.seendate || ''));
    if (!publishedAt || !withinWeek(publishedAt, period)) return null;
    const finalTitle = meta.title || title;
    const description = meta.description;
    const fact = description ? `O artigo reporta: ${finalTitle}. ${description}` : `O artigo foi publicado com o título: ${finalTitle}`;
    const category = categoryFor(`${finalTitle} ${description}`);
    if (!category) return null;
    const explanation = categoryExplanation(category);
    return { title: finalTitle, description, url: finalUrl.toString(), domain: finalUrl.hostname.replace(/^www\./, ''), publishedAt, category, fact, ...explanation };
  } catch { return null; }
}
async function fetchNews(period: { start: string; end: string }): Promise<Article[]> {
  const query = 'sourcecountry:Brazil sourcelang:portuguese (Ibovespa OR acoes OR "fundos imobiliarios" OR FII OR Selic OR CDI OR balanco OR resultados OR CVM OR regulacao OR tributacao)';
  const params = new URLSearchParams({ query, mode: 'artlist', format: 'json', maxrecords: '250', sort: 'HybridRel', startdatetime: compactDate(period.start), enddatetime: compactDate(period.end, true) });
  const response = await fetch(`https://api.gdeltproject.org/api/v2/doc/doc?${params}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`news_provider_${response.status}`);
  const payload = await response.json() as { articles?: GdeltArticle[] };
  const candidates = (payload.articles || []).filter(item => {
    const url = allowedUrl(String(item.url || ''));
    return url && String(item.sourcecountry || '').toLowerCase() === 'brazil' && (!item.language || String(item.language).toLowerCase().includes('portuguese'));
  }).slice(0, 40);
  const verified = await mapLimited(candidates, 6, item => getArticle(item, period));
  const deduplicated = new Map<string, Article>();
  for (const article of verified) if (article && !deduplicated.has(article.url)) deduplicated.set(article.url, article);
  const all = [...deduplicated.values()];
  const selected: Article[] = [];
  for (const category of categories) { const article = all.find(item => item.category === category); if (article) selected.push(article); }
  for (const article of all) if (selected.length < 5 && !selected.some(item => item.url === article.url)) selected.push(article);
  return selected.slice(0, 5);
}
function formatDigest(period: { start: string; end: string }, articles: Article[]) {
  const start = new Intl.DateTimeFormat('pt-BR', { timeZone: zone, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${period.start}T12:00:00-03:00`));
  const end = new Intl.DateTimeFormat('pt-BR', { timeZone: zone, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${period.end}T12:00:00-03:00`));
  const lines = [`📚 <b>Panorama semanal de investimentos</b>`, `<i>Semana anterior: ${start} a ${end} · resumo independente do TUUDO</i>`, `<i>Notícias verificadas em fontes públicas. A leitura de impacto é educativa, não recomendação de investimento.</i>`];
  if (!articles.length) lines.push('', 'Não encontrei notícias elegíveis em fontes confiáveis com data e página original verificáveis neste período. Para não inventar fatos, não incluí notícias.');
  else {
    for (const [index, article] of articles.entries()) {
      const date = new Intl.DateTimeFormat('pt-BR', { timeZone: zone, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(article.publishedAt));
      lines.push('', `<b>${index + 1}. ${htmlEscape(article.category)} · ${date}</b>`, `<b>${htmlEscape(article.title)}</b>`, `<b>Fato reportado pela fonte:</b> ${htmlEscape(article.fact)}`, `<b>Possível impacto (interpretação TUUDO):</b> ${htmlEscape(article.impact)}`, `<b>Projeção / incerteza:</b> ${htmlEscape(article.interpretation)}`, `<b>Fonte:</b> <a href="${htmlEscape(article.url)}">${htmlEscape(article.domain)}</a>`);
    }
    if (articles.length < 5) lines.push('', `<i>Foram incluídas ${articles.length} notícia(s), menos de cinco, porque as demais não passaram pela verificação de fonte, data e página original.</i>`);
  }
  return lines;
}
function splitMessages(lines: string[], limit = 3500) {
  const messages: string[] = []; let current = '';
  for (const line of lines) {
    const next = current ? `${current}\n${line}` : line;
    if (next.length > limit && current) { messages.push(current); current = line; }
    else current = next;
  }
  if (current) messages.push(current);
  return messages;
}
async function sendTelegram(chatId: string, text: string) {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }), signal: AbortSignal.timeout(15_000) });
  const result = await response.json().catch(() => ({})) as { ok?: boolean };
  if (!response.ok || !result.ok) throw new Error(`telegram_send_${response.status}`);
}
async function claim(userId: string, period: { start: string; end: string }, sendType: 'weekly' | 'test') {
  const result = await admin!.rpc('claim_telegram_news_delivery', { p_user_id: userId, p_week_start: period.start, p_send_type: sendType });
  if (result.error) throw new Error('delivery_claim_failed');
  return typeof result.data === 'string' ? result.data : null;
}
async function finish(id: string, status: 'sent' | 'failed', lines: string[], articles: Article[], errorCode = '') {
  const result = await admin!.rpc('finish_telegram_news_delivery', { p_id: id, p_status: status, p_content: lines.map(line => decodeEntities(line.replace(/<[^>]*>/g, ''))).join('\n').slice(0, 24000), p_source_links: articles.map(article => article.url), p_error_code: errorCode });
  if (result.error) throw new Error('delivery_status_save_failed');
}
async function sendDigest(chatId: string, id: string, period: { start: string; end: string }, articles: Article[]) {
  const lines = formatDigest(period, articles);
  try {
    for (const message of splitMessages(lines)) await sendTelegram(chatId, message);
    await finish(id, 'sent', lines, articles);
    return true;
  } catch (error) {
    console.error('telegram_weekly_news_delivery_failed', { code: error instanceof Error && error.message.startsWith('telegram_send_') ? error.message : 'delivery_failed' });
    await finish(id, 'failed', lines, articles, error instanceof Error && error.message.startsWith('telegram_send_') ? error.message : 'delivery_failed');
    return false;
  }
}
async function markSourceFailure(id: string) {
  await finish(id, 'failed', ['O panorama não foi enviado porque a fonte de notícias não respondeu ou não forneceu dados verificáveis.'], [], 'news_source_unavailable');
}
async function cronAuthorized(token: string) {
  const result = await admin!.rpc('verify_push_cron_token', { candidate: token });
  return !result.error && result.data === true;
}

Deno.serve(async request => {
  const origin = request.headers.get('origin') || '';
  if (!allowedOrigin(origin)) return respond({ error: 'forbidden' }, 403);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: respond({}, 200, origin).headers });
  if (request.method !== 'POST') return respond({ error: 'method_not_allowed' }, 405, origin);
  if (!admin || !botToken) return respond({ error: 'unavailable' }, 503, origin);
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token || token.length > 4096) return respond({ error: 'unauthorized' }, 401, origin);
  let body: { action?: unknown };
  try { const raw = await request.text(); if (raw.length > 1024) return respond({ error: 'invalid_request' }, 400, origin); const parsed: unknown = JSON.parse(raw); if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return respond({ error: 'invalid_request' }, 400, origin); body = parsed as { action?: unknown }; }
  catch { return respond({ error: 'invalid_request' }, 400, origin); }
  const isCron = await cronAuthorized(token);
  let userId = '';
  if (!isCron) {
    const auth = await admin.auth.getUser(token);
    if (auth.error || !auth.data.user) return respond({ error: 'unauthorized' }, 401, origin);
    userId = auth.data.user.id;
    if (body.action !== 'test') return respond({ error: 'forbidden' }, 403, origin);
  } else if (body.action !== 'scheduled') return respond({ error: 'forbidden' }, 403, origin);

  const period = previousWeek();
  if (!isCron) {
    const connection = await admin.from('telegram_connections').select('chat_id').eq('user_id', userId).maybeSingle();
    if (connection.error) return respond({ error: 'telegram_connection_unavailable' }, 500, origin);
    if (!connection.data) return respond({ error: 'telegram_not_connected' }, 409, origin);
    const id = await claim(userId, period, 'test');
    if (!id) return respond({ error: 'test_record_unavailable' }, 500, origin);
    let articles: Article[];
    try { articles = await fetchNews(period); }
    catch (error) { console.error('telegram_weekly_news_source_failed', { code: error instanceof Error && error.message.startsWith('news_provider_') ? error.message : 'source_fetch_failed' }); await markSourceFailure(id); return respond({ error: 'news_unavailable' }, 502, origin); }
    const sent = await sendDigest(connection.data.chat_id, id, period, articles);
    return respond({ sent, articleCount: articles.length }, sent ? 200 : 502, origin);
  }

  const preferences = await admin.from('telegram_news_preferences').select('user_id').eq('enabled', true);
  if (preferences.error) return respond({ error: 'preferences_unavailable' }, 500, origin);
  if (!preferences.data?.length) return respond({ processed: 0, articleCount: 0 }, 200, origin);
  const connections = await admin.from('telegram_connections').select('user_id,chat_id').in('user_id', preferences.data.map(row => row.user_id));
  if (connections.error) return respond({ error: 'telegram_connections_unavailable' }, 500, origin);
  const connectionsByUser = new Map((connections.data || []).map(item => [item.user_id, item.chat_id]));
  const recipients: Array<{ chatId: string; deliveryId: string }> = [];
  for (const preference of preferences.data) {
    const chatId = connectionsByUser.get(preference.user_id);
    const id = await claim(preference.user_id, period, 'weekly');
    if (!id) continue;
    if (!chatId) { await finish(id, 'failed', ['O panorama não foi enviado porque não há um chat Telegram vinculado.'], [], 'telegram_not_connected'); continue; }
    recipients.push({ chatId, deliveryId: id });
  }
  if (!recipients.length) return respond({ processed: 0, articleCount: 0, weekStart: period.start }, 200, origin);
  let articles: Article[];
  try { articles = await fetchNews(period); }
  catch (error) {
    console.error('telegram_weekly_news_source_failed', { code: error instanceof Error && error.message.startsWith('news_provider_') ? error.message : 'source_fetch_failed' });
    for (const recipient of recipients) await markSourceFailure(recipient.deliveryId);
    return respond({ error: 'news_unavailable', processed: 0, weekStart: period.start }, 502, origin);
  }
  let processed = 0;
  for (const recipient of recipients) if (await sendDigest(recipient.chatId, recipient.deliveryId, period, articles)) processed++;
  return respond({ processed, articleCount: articles.length, weekStart: period.start }, 200, origin);
});
