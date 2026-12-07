import { createClient } from 'npm:@supabase/supabase-js@2';
import { dailyPositionMovement, lastKnownInvestmentQuote, quoteUnitValueBrl, replayInvestmentPositions } from './portfolio.mjs';

const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
const admin = supabaseUrl && serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const timezone = 'America/Sao_Paulo';
const money = (cents: number, signed = false) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', signDisplay: signed ? 'always' : 'auto' }).format(cents / 100);

function localDate(value: string | undefined) {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (!Number.isFinite(date.valueOf())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = (type: string) => parts.find(item => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function validDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
}

function weekStart(date: string) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  const offset = day === 0 ? 6 : day - 1;
  const start = new Date(`${date}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - offset);
  return start.toISOString().slice(0, 10);
}

function escapeHtml(value: string) { return value.replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char] || char); }

async function sendTelegram(chatId: string, text: string) {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    signal: AbortSignal.timeout(15_000),
  });
  const result = await response.json().catch(() => ({})) as { ok?: boolean; description?: string };
  if (!response.ok || !result.ok) throw new Error(`telegram_send_${response.status}`);
}

async function requestQuotes(symbols: string[], authorization: string, userAuthorized = false) {
  const response = await fetch(`${supabaseUrl}/functions/v1/investment-quotes`, {
    method: 'POST', headers: { authorization, 'content-type': 'application/json', ...(userAuthorized ? { origin: 'https://tuudo-tuudox.vercel.app' } : {}) },
    body: JSON.stringify({ symbols }), signal: AbortSignal.timeout(150_000),
  });
  if (!response.ok) throw new Error(`quote_service_${response.status}`);
  return await response.json() as { quotes?: Array<{ ticker: string; price: number; currency: 'BRL' | 'USD'; fxRateToBrl?: number; fetchedAt: string; marketTime?: string }>; unavailable?: string[]; needsToken?: boolean; needsAlphaVantageToken?: boolean; providerLimitReached?: boolean };
}

function previousQuoteFor(ticker: string, history: Array<Record<string, any>>, stateQuotes: Array<Record<string, any>>, date: string) {
  const historical = history.find(row => row.ticker === ticker);
  if (historical) return { price: Number(historical.price), currency: historical.currency, fxRateToBrl: Number(historical.fx_rate_to_brl) };
  const cached = stateQuotes.find(quote => String(quote.ticker || '').toUpperCase() === ticker);
  if (!cached) return null;
  const previousDate = localDate(String(cached.marketTime || cached.fetchedAt || ''));
  if (!previousDate || previousDate >= date) return null;
  return { price: Number(cached.price), currency: cached.currency, fxRateToBrl: Number(cached.fxRateToBrl) };
}

function reportText(date: string, positions: Array<Record<string, any>>, freshQuotes: Map<string, any>, movementRows: Array<Record<string, any>>, stale: Array<{ ticker: string; valueCents: number | null }>, unpriced: string[], weeklyRows: Array<Record<string, any>>, providerNotes: string[]) {
  const values = positions.map(position => {
    const quote = freshQuotes.get(position.ticker) || position.lastKnownQuote || position.cachedQuote;
    const unitValue = quoteUnitValueBrl(quote);
    const savedValue = Number(position.cachedValueBrlCents);
    return { ...position, quote, currentCents: unitValue === null ? Number.isFinite(savedValue) && savedValue > 0 ? Math.round(savedValue) : null : Math.round(position.quantity * unitValue * 100) };
  });
  const portfolioValue = values.reduce((sum, item) => sum + (item.currentCents ?? 0), 0);
  const knownMovement = movementRows.filter(item => item.daily_change_brl_cents !== null && item.daily_change_brl_cents !== undefined);
  const change = knownMovement.reduce((sum, item) => sum + Number(item.daily_change_brl_cents), 0);
  const reference = knownMovement.reduce((sum, item) => sum + Number(item.reference_value_brl_cents || 0), 0);
  const dateLabel = new Intl.DateTimeFormat('pt-BR', { timeZone: timezone, weekday: 'long', day: '2-digit', month: '2-digit' }).format(new Date(`${date}T12:00:00-03:00`));
  const lines = [`<b>📊 Carteira · ${dateLabel}</b>`, `Valor com as últimas cotações disponíveis: <b>${money(portfolioValue)}</b>`];
  if (knownMovement.length) lines.push(`Variação de hoje: <b>${money(change, true)}</b>${reference > 0 ? ` (${(change / reference * 100).toLocaleString('pt-BR', { signDisplay: 'always', maximumFractionDigits: 2 })}%)` : ''}`);
  else lines.push('Ainda não há uma cotação anterior para comparar a variação de hoje.');

  const byTicker = new Map(knownMovement.map(row => [row.ticker, row]));
  const movers = [...byTicker.values()].sort((a, b) => Number(b.daily_change_brl_cents) - Number(a.daily_change_brl_cents));
  if (movers.length) {
    lines.push('', '<b>Ativos · variação de hoje</b>');
    for (const row of movers) {
      const amount = Number(row.daily_change_brl_cents);
      const base = Number(row.reference_value_brl_cents || 0);
      const percent = base > 0 ? ` · ${(amount / base * 100).toLocaleString('pt-BR', { signDisplay: 'always', maximumFractionDigits: 2 })}%` : '';
      lines.push(`${amount > 0 ? '🟢' : amount < 0 ? '🔴' : '⚪'} ${escapeHtml(row.ticker)}: ${money(amount, true)}${percent}`);
    }
  }
  if (stale.length) lines.push('', `<i>Sem cotação nova hoje; mantive o último valor conhecido: ${stale.map(item => `${escapeHtml(item.ticker)}${item.valueCents ? ` (${money(item.valueCents)})` : ''}`).join(', ')}.</i>`);
  if (unpriced.length) lines.push(`<i>Sem preço cadastrado: ${escapeHtml(unpriced.join(', '))}.</i>`);
  for (const note of providerNotes) lines.push(`<i>${escapeHtml(note)}</i>`);

  if (new Date(`${date}T12:00:00Z`).getUTCDay() === 5) {
    const days = new Map<string, Array<Record<string, any>>>();
    for (const row of weeklyRows) {
      if (!days.has(row.snapshot_date)) days.set(row.snapshot_date, []);
      days.get(row.snapshot_date)!.push(row);
    }
    let weeklyChange = 0;
    let weeklyReturn = 1;
    let comparableDays = 0;
    const tickerChanges = new Map<string, number>();
    for (const dayRows of days.values()) {
      const valid = dayRows.filter(row => row.daily_change_brl_cents !== null && Number(row.reference_value_brl_cents) > 0);
      if (!valid.length) continue;
      const dayChange = valid.reduce((sum, row) => sum + Number(row.daily_change_brl_cents), 0);
      const dayReference = valid.reduce((sum, row) => sum + Number(row.reference_value_brl_cents), 0);
      weeklyChange += dayChange;
      weeklyReturn *= 1 + dayChange / dayReference;
      comparableDays++;
      for (const row of valid) tickerChanges.set(row.ticker, (tickerChanges.get(row.ticker) || 0) + Number(row.daily_change_brl_cents));
    }
    const start = weekStart(date);
    lines.push('', `<b>Semana · ${start.slice(8, 10)}/${start.slice(5, 7)} a ${date.slice(8, 10)}/${date.slice(5, 7)}</b>`);
    if (comparableDays) {
      lines.push(`Variação acumulada pelas cotações: <b>${money(weeklyChange, true)}</b> (${((weeklyReturn - 1) * 100).toLocaleString('pt-BR', { signDisplay: 'always', maximumFractionDigits: 2 })}%)`);
      lines.push(`Baseado em ${comparableDays} dia(s) com comparação disponível.`);
      const weeklyMovers = [...tickerChanges.entries()].sort((a, b) => b[1] - a[1]);
      if (weeklyMovers.length) lines.push(...weeklyMovers.map(([ticker, cents]) => `${cents > 0 ? '🟢' : cents < 0 ? '🔴' : '⚪'} ${escapeHtml(ticker)}: ${money(cents, true)}`));
    } else lines.push('Ainda não há histórico suficiente nesta semana para calcular a variação acumulada.');
  }
  return lines.join('\n').slice(0, 3900);
}

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!admin || !botToken) return new Response('Unavailable', { status: 503 });
  const authorization = request.headers.get('Authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return new Response('Unauthorized', { status: 401 });
  const verification = await admin.rpc('verify_push_cron_token', { candidate: token });
  const cronAuthorized = !verification.error && verification.data === true;
  let body: { action?: unknown; date?: unknown } = {};
  try { body = await request.json() as typeof body; } catch { /* Invalid or empty body is rejected below. */ }
  let requestedUserId = '';
  if (!cronAuthorized) {
    const { data: { user }, error: userError } = await admin.auth.getUser(token);
    if (userError || !user || body.action !== 'retry') return new Response('Unauthorized', { status: 401 });
    requestedUserId = user.id;
  }

  let date: string;
  try {
    date = validDate(body.date) ? body.date : '';
  } catch { date = ''; }
  if (!date) return new Response(JSON.stringify({ error: 'invalid_date' }), { status: 400, headers: { 'content-type': 'application/json' } });
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  if (weekday < 1 || weekday > 5) return new Response(JSON.stringify({ skipped: 'weekend' }), { headers: { 'content-type': 'application/json' } });

  if (requestedUserId) {
    const previous = await admin.from('investment_digest_deliveries').select('status').eq('user_id', requestedUserId).eq('digest_date', date).maybeSingle();
    if (previous.error || previous.data?.status !== 'failed') return Response.json({ error: 'delivery_not_retryable' }, { status: 409 });
  }

  let connectionQuery = admin.from('telegram_connections').select('user_id,chat_id');
  if (requestedUserId) connectionQuery = connectionQuery.eq('user_id', requestedUserId);
  const connectionsResult = await connectionQuery;
  if (connectionsResult.error) return new Response(JSON.stringify({ error: 'connections_unavailable' }), { status: 500 });
  const connections = connectionsResult.data || [];
  if (!connections.length) return new Response(JSON.stringify({ processed: 0 }), { headers: { 'content-type': 'application/json' } });
  const userIds = connections.map(item => item.user_id);
  const financeResult = await admin.from('finance_snapshots').select('user_id,state').in('user_id', userIds);
  if (financeResult.error) return new Response(JSON.stringify({ error: 'finance_data_unavailable' }), { status: 500 });
  const states = new Map((financeResult.data || []).map(item => [item.user_id, item.state || {}]));
  const portfolios = connections.map(connection => {
    const state = states.get(connection.user_id) || {};
    return { connection, state, ...replayInvestmentPositions(state) };
  });

  const brazilSymbols = [...new Set(portfolios.flatMap(item => item.positions.filter(position => /^[A-Z]{4}\d{1,2}$/.test(position.ticker)).map(position => position.ticker)))];
  const dollarSymbols = [...new Set(portfolios.flatMap(item => item.positions.filter(position => position.currency === 'USD').map(position => position.ticker)))];
  const allowedDollarSymbols = dollarSymbols.slice(0, 24);
  const globallyUnavailable = dollarSymbols.slice(24);
  const requestAuthorization = authorization;
  const quoteResults: Array<{ quotes?: Array<Record<string, any>>; unavailable?: string[]; needsToken?: boolean; needsAlphaVantageToken?: boolean; providerLimitReached?: boolean }> = [];
  try {
    const firstBatch = [...brazilSymbols.slice(0, 16), ...allowedDollarSymbols];
    if (firstBatch.length) quoteResults.push(await requestQuotes(firstBatch, requestAuthorization, Boolean(requestedUserId)));
    for (let offset = 16; offset < brazilSymbols.length; offset += 40) {
      quoteResults.push(await requestQuotes(brazilSymbols.slice(offset, offset + 40), requestAuthorization, Boolean(requestedUserId)));
    }
  } catch (error) {
    console.error('investment_digest_quote_fetch_failed', { error: error instanceof Error ? error.message : 'unknown' });
  }
  const returnedQuotes = quoteResults.flatMap(result => result.quotes || []);
  const unavailable = new Set([...globallyUnavailable, ...quoteResults.flatMap(result => result.unavailable || [])]);
  const providerNotes = new Set<string>();
  if (globallyUnavailable.length) providerNotes.add('A fonte gratuita cobre até 24 ativos em dólar por dia; os demais ficaram sem atualização.');
  if (quoteResults.some(result => result.needsToken)) providerNotes.add('A fonte brasileira sinalizou que o token BRAPI é necessário para parte das consultas.');
  if (quoteResults.some(result => result.needsAlphaVantageToken)) providerNotes.add('Configure ALPHA_VANTAGE_API_KEY para consultar ativos dos EUA.');
  if (quoteResults.some(result => result.providerLimitReached)) providerNotes.add('O limite diário da fonte dos EUA foi atingido.');

  const freshQuotes = new Map<string, Record<string, any>>();
  for (const quote of returnedQuotes) {
    const ticker = String(quote.ticker || '').toUpperCase();
    const quotedDate = localDate(String(quote.marketTime || quote.fetchedAt || ''));
    if (quotedDate !== date || quoteUnitValueBrl(quote) === null) { unavailable.add(ticker); continue; }
    freshQuotes.set(ticker, { ...quote, ticker, source: 'automatic' });
    unavailable.delete(ticker);
  }

  let processed = 0;
  for (const { connection, state, positions, issues } of portfolios) {
    if (!positions.length) continue;
    const claim = await admin.rpc('claim_investment_digest', { p_user_id: connection.user_id, p_digest_date: date });
    if (claim.error || claim.data !== true) continue;
    try {
      const stateQuotes = Array.isArray(state.investmentQuotes) ? state.investmentQuotes as Array<Record<string, any>> : [];
      const cachedByTicker = new Map(stateQuotes.map(quote => [String(quote.ticker || '').toUpperCase(), quote]));
      const latestHistoryResult = await admin.rpc('latest_investment_quote_history', { p_user_id: connection.user_id, p_before_date: date });
      if (latestHistoryResult.error) throw new Error('latest_quote_history_read_failed');
      const lastKnownByTicker = new Map<string, Record<string, any>>();
      const stale: Array<{ ticker: string; valueCents: number | null }> = [];
      const unpriced: string[] = [];
      const positionsWithCachedQuotes = positions.map(position => {
        const stateQuote = cachedByTicker.get(position.ticker);
        const lastKnownQuote = lastKnownInvestmentQuote(position.ticker, stateQuotes, latestHistoryResult.data || [], date);
        if (!freshQuotes.has(position.ticker)) {
          if (lastKnownQuote) {
            lastKnownByTicker.set(position.ticker, lastKnownQuote);
            const unitValue = quoteUnitValueBrl(lastKnownQuote);
            stale.push({ ticker: position.ticker, valueCents: unitValue === null ? null : Math.round(position.quantity * unitValue * 100) });
          }
          else if (Number(position.cachedValueBrlCents) > 0) stale.push({ ticker: position.ticker, valueCents: Math.round(Number(position.cachedValueBrlCents)) });
          else unpriced.push(position.ticker);
        }
        return { ...position, cachedQuote: stateQuote, lastKnownQuote };
      });
      const userQuotes = [...freshQuotes.values()].filter(quote => positions.some(position => position.ticker === quote.ticker));
      if (userQuotes.length) {
        const merged = await admin.rpc('merge_investment_quotes', { p_user_id: connection.user_id, p_quotes: userQuotes });
        if (merged.error) throw new Error('quote_state_update_failed');
      }

      const historyResult = await admin.from('investment_quote_daily_history').select('snapshot_date,ticker,price,currency,fx_rate_to_brl').eq('user_id', connection.user_id).lt('snapshot_date', date).gte('snapshot_date', new Date(new Date(`${date}T12:00:00Z`).valueOf() - 14 * 86400000).toISOString().slice(0, 10)).order('snapshot_date', { ascending: false });
      if (historyResult.error) throw new Error('quote_history_read_failed');
      const previousRows = historyResult.data || [];
      const rows = [];
      for (const position of positions) {
        const isFresh = freshQuotes.has(position.ticker);
        const quote = freshQuotes.get(position.ticker) || lastKnownByTicker.get(position.ticker);
        if (!quote) continue;
        const previous = isFresh ? previousQuoteFor(position.ticker, previousRows, stateQuotes, date) : null;
        const movement = isFresh && previous ? dailyPositionMovement(position, quote, previous) : null;
        const unitValue = quoteUnitValueBrl(quote)!;
        const fx = quote.currency === 'USD' ? Number(quote.fxRateToBrl) : 1;
        rows.push({
          user_id: connection.user_id,
          snapshot_date: date,
          ticker: position.ticker,
          name: position.name,
          quantity: position.quantity,
          price: quote.price,
          currency: quote.currency,
          fx_rate_to_brl: fx,
          market_value_brl_cents: Math.round(position.quantity * unitValue * 100),
          reference_value_brl_cents: movement?.referenceCents ?? null,
          daily_change_brl_cents: movement?.changeCents ?? null,
          market_time: String(quote.marketTime || quote.fetchedAt),
        });
      }
      if (rows.length) {
        const saved = await admin.from('investment_quote_daily_history').upsert(rows, { onConflict: 'user_id,snapshot_date,ticker' });
        if (saved.error) throw new Error('quote_history_save_failed');
      }

      const weeklyStart = weekStart(date);
      const weeklyResult = await admin.from('investment_quote_daily_history').select('snapshot_date,ticker,daily_change_brl_cents,reference_value_brl_cents').eq('user_id', connection.user_id).gte('snapshot_date', weeklyStart).lte('snapshot_date', date).order('snapshot_date');
      if (weeklyResult.error) throw new Error('weekly_history_read_failed');
      const userNotes = [...providerNotes, ...issues.map(issue => `Inconsistência na carteira: ${issue}`)];
      const text = reportText(date, positionsWithCachedQuotes, freshQuotes, rows, stale, unpriced, weeklyResult.data || [], userNotes);
      await sendTelegram(connection.chat_id, text);
      const finished = await admin.rpc('finish_investment_digest', { p_user_id: connection.user_id, p_digest_date: date, p_status: 'sent', p_error_code: '' });
      if (finished.error) throw new Error('digest_status_update_failed');
      processed++;
    } catch (error) {
      console.error('investment_digest_user_failed', { error: error instanceof Error ? error.message : 'unknown' });
      await admin.rpc('finish_investment_digest', { p_user_id: connection.user_id, p_digest_date: date, p_status: 'failed', p_error_code: error instanceof Error ? error.message : 'unknown' });
    }
  }
  return new Response(JSON.stringify({ sent: requestedUserId ? processed === 1 : undefined, processed, date, quoted: freshQuotes.size, unavailable: [...unavailable] }), { headers: { 'content-type': 'application/json' } });
});
