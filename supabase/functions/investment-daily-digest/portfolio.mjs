const tickerKey = value => String(value || '').trim().toUpperCase();
const appTickerKey = value => String(value || '').trim().toLocaleUpperCase('pt-BR');
const brokerKey = value => String(value || '').trim().toLocaleUpperCase('pt-BR').replace(/[^A-Z0-9]/g, '');
const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const brl = (amount, rate) => Math.round(amount * rate);

function samePosition(position, operation) {
  if (appTickerKey(position.ticker) !== appTickerKey(operation.ticker)) return false;
  return position.accountId && operation.accountId
    ? position.accountId === operation.accountId
    : brokerKey(position.broker) === brokerKey(operation.broker);
}

function sameAsset(left, right) {
  if (appTickerKey(left.ticker) !== appTickerKey(right.ticker)) return false;
  return left.accountId && right.accountId
    ? left.accountId === right.accountId
    : brokerKey(left.broker) === brokerKey(right.broker);
}

export function replayInvestmentPositions(state = {}) {
  const positions = Array.isArray(state.investments)
    ? state.investments.filter(item => item && typeof item === 'object').map(item => ({ ...item }))
    : [];
  const operations = Array.isArray(state.investmentOperations) ? state.investmentOperations : [];
  const balanceDate = typeof state.balanceDate === 'string' ? state.balanceDate.slice(0, 10) : '';
  const issues = [];

  for (const op of [...operations].filter(item => item && typeof item === 'object').sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.id).localeCompare(String(b.id)))) {
    if (balanceDate && String(op.date || '') < balanceDate) continue;
    if (op.kind === 'dividendo') continue;
    const index = positions.findIndex(item => samePosition(item, op));
    const quantity = number(op.quantity);

    if (op.kind === 'compra') {
      if (!(quantity > 0)) {
        issues.push(`Compra de ${tickerKey(op.ticker)} em ${String(op.date || 'data não informada')}: quantidade inválida; operação ignorada.`);
        continue;
      }
      const rate = number(op.fxRateToBrl) || 1;
      const amount = number(op.amountCents);
      const fee = number(op.feeCents);
      const purchaseValue = brl(amount, rate);
      const purchaseCost = purchaseValue + brl(fee, rate);
      if (index < 0) {
        positions.push({ id: `operation:${op.id}`, ticker: op.ticker, name: op.name, type: op.assetType, quantity, currency: op.currency, broker: op.broker, accountId: op.accountId, currentValueBrl: purchaseValue, costValueBrl: purchaseCost, active: true });
      } else {
        const item = positions[index];
        const mark = number(item.quantity) > 0 ? number(item.currentValueBrl) / number(item.quantity) : amount * rate / quantity;
        positions[index] = { ...item, quantity: number(item.quantity) + quantity, currentValueBrl: Math.round(number(item.currentValueBrl) + mark * quantity), costValueBrl: number(item.costValueBrl) + purchaseCost, active: true, name: op.name || item.name, currency: op.currency || item.currency };
      }
      continue;
    }

    if (op.kind === 'venda') {
      if (!(quantity > 0)) {
        issues.push(`Venda de ${tickerKey(op.ticker)} em ${String(op.date || 'data não informada')}: quantidade inválida; mantive as posições anteriores.`);
        continue;
      }
      if (index < 0) {
        issues.push(`Venda de ${tickerKey(op.ticker)} em ${String(op.date || 'data não informada')}: posição de origem não encontrada; mantive as posições anteriores.`);
        continue;
      }
      const item = positions[index];
      const held = number(item.quantity);
      if (!(held > 0) || held + 1e-8 < quantity) {
        issues.push(`Venda de ${tickerKey(op.ticker)} em ${String(op.date || 'data não informada')}: quantidade excede a posição disponível; mantive as posições anteriores.`);
        continue;
      }
      const fraction = quantity / held;
      positions[index] = { ...item, quantity: Math.max(0, held - quantity), currentValueBrl: Math.max(0, number(item.currentValueBrl) - Math.round(number(item.currentValueBrl) * fraction)), costValueBrl: Math.max(0, number(item.costValueBrl) - Math.round(number(item.costValueBrl) * fraction)), active: held - quantity > 1e-8 };
      continue;
    }
    issues.push(`Operação de ${tickerKey(op.ticker)} em ${String(op.date || 'data não informada')}: tipo desconhecido; operação ignorada.`);
  }

  for (const move of [...(Array.isArray(state.investmentTransfers) ? state.investmentTransfers : [])]
    .filter(item => item && typeof item === 'object')
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.id).localeCompare(String(b.id)))) {
    if (balanceDate && String(move.date || '') < balanceDate) continue;
    const source = positions.find(item => item.active && sameAsset(item, { ticker: move.ticker, broker: move.fromBroker, accountId: move.fromAccountId }));
    const quantity = number(move.quantity);
    if (!source || !(quantity > 0) || number(source.quantity) + 1e-8 < quantity) {
      issues.push(`Transferência de ${tickerKey(move.ticker)} em ${String(move.date || 'data não informada')}: origem indisponível ou quantidade excedente; mantive as posições anteriores.`);
      continue;
    }
    const fraction = quantity / number(source.quantity);
    const moved = {
      ...source,
      id: `transfer:${move.id}`,
      quantity,
      currentValueBrl: Math.round(number(source.currentValueBrl) * fraction),
      costValueBrl: Math.round(number(source.costValueBrl) * fraction),
      broker: move.toBroker,
      accountId: move.toAccountId,
      active: true,
    };
    source.quantity = Math.max(0, number(source.quantity) - quantity);
    source.currentValueBrl = Math.max(0, number(source.currentValueBrl) - moved.currentValueBrl);
    source.costValueBrl = Math.max(0, number(source.costValueBrl) - moved.costValueBrl);
    source.active = source.quantity > 1e-8;
    const target = positions.find(item => item.active && sameAsset(item, moved));
    if (target) {
      target.quantity = number(target.quantity) + moved.quantity;
      target.currentValueBrl = number(target.currentValueBrl) + moved.currentValueBrl;
      target.costValueBrl = number(target.costValueBrl) + moved.costValueBrl;
    } else positions.push(moved);
  }

  const byTicker = new Map();
  for (const item of positions) {
    const ticker = tickerKey(item.ticker);
    const quantity = number(item.quantity);
    if (!ticker || !(quantity > 0) || item.active === false) continue;
    const current = byTicker.get(ticker) || { ticker, name: String(item.name || ticker), quantity: 0, currency: item.currency === 'USD' ? 'USD' : 'BRL', cachedValueBrlCents: 0 };
    current.quantity += quantity;
    current.cachedValueBrlCents += Math.max(0, Math.round(number(item.currentValueBrl)));
    if (current.name === ticker && item.name) current.name = String(item.name);
    if (item.currency === 'USD') current.currency = 'USD';
    byTicker.set(ticker, current);
  }
  return {
    positions: [...byTicker.values()],
    issues,
  };
}

export function investmentPositionsFromState(state = {}) {
  return replayInvestmentPositions(state).positions;
}

export function quoteUnitValueBrl(quote) {
  const price = Number(quote?.price);
  const fx = quote?.currency === 'USD' ? Number(quote.fxRateToBrl) : 1;
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(fx) || fx <= 0) return null;
  return price * fx;
}

function localQuoteDate(value) {
  if (typeof value !== 'string' || !value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (!Number.isFinite(date.valueOf())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = (type) => parts.find(item => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function lastKnownInvestmentQuote(ticker, stateQuotes = [], _historyRows = [], asOfDate) {
  const key = tickerKey(ticker);
  const candidates = [];
  for (const quote of stateQuotes) {
    if (tickerKey(quote?.ticker) !== key) continue;
    const date = localQuoteDate(quote.fetchedAt || quote.marketTime);
    if (date && date <= asOfDate && quoteUnitValueBrl(quote) !== null) candidates.push({ quote, date });
  }
  candidates.sort((a, b) => b.date.localeCompare(a.date));
  return candidates[0]?.quote || null;
}

export function dailyPositionMovement(position, quote, previousQuote) {
  const unit = quoteUnitValueBrl(quote);
  const previousUnit = quoteUnitValueBrl(previousQuote);
  const quantity = Number(position.quantity);
  if (unit === null || previousUnit === null || !Number.isFinite(quantity) || quantity <= 0) return null;
  const valueCents = Math.round(quantity * unit * 100);
  const referenceCents = Math.round(quantity * previousUnit * 100);
  return { valueCents, referenceCents, changeCents: valueCents - referenceCents, changePercent: referenceCents > 0 ? (valueCents - referenceCents) / referenceCents : null };
}
