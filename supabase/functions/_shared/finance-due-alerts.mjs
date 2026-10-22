function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T12:00:00Z`));
}

function daysBetween(today, dueDate) {
  return Math.round((Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

function invoiceDueDate(month, dueDay) {
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return `${year}-${String(monthNumber).padStart(2, '0')}-${String(Math.min(dueDay, lastDay)).padStart(2, '0')}`;
}

function numeric(value) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : 0;
}

/** Returns unpaid bills and card invoice balances for reminder delivery and summaries. */
export function buildFinanceDueAlerts(state, preferences, today) {
  if (!state || !Array.isArray(state.accounts) || !Array.isArray(state.movements) || !Array.isArray(state.cards) || !Array.isArray(state.charges)) return [];
  const excludedAccounts = new Set(preferences.excluded_account_ids || []);
  const excludedCards = new Set(preferences.excluded_card_ids || []);
  const ahead = Number.isInteger(preferences.days_ahead) && preferences.days_ahead >= 0 ? preferences.days_ahead : 14;
  const investmentAccountIds = new Set([
    ...(state.investments || []).map(item => item.accountId),
    ...(state.investmentOperations || []).map(item => item.accountId),
  ].filter(id => typeof id === 'string'));
  const isInvestmentAccount = account => investmentAccountIds.has(account.id) || /nomad|rico/i.test(account.name);
  const links = state.invoiceLinks || [];
  const linkedMovementIds = new Set(links.flatMap(link => link.movementIds || []));
  const alerts = [];

  for (const movement of state.movements) {
    const account = state.accounts.find(item => item.id === movement.accountId);
    if (movement.type !== 'despesa' || movement.status !== 'pendente' || numeric(movement.cents) <= 0
      || linkedMovementIds.has(movement.id) || !account || isInvestmentAccount(account) || excludedAccounts.has(account.id)
      || !validDate(movement.date)) continue;
    const daysUntilDue = daysBetween(today, movement.date);
    if (daysUntilDue <= ahead) alerts.push({ key: `movement:${movement.id}`, daysUntilDue, dueDate: movement.date, cents: numeric(movement.cents), currency: account.currency || 'BRL', description: movement.title || 'Conta pendente' });
  }

  for (const card of state.cards) {
    if (excludedCards.has(card.id) || !Number.isInteger(card.dueDay) || card.dueDay < 1 || card.dueDay > 31) continue;
    const months = new Set(state.charges.filter(charge => charge.cardId === card.id && charge.status === 'aberta').map(charge => charge.month));
    for (const month of months) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) continue;
      const cardCharges = state.charges.filter(charge => charge.cardId === card.id && charge.month === month && charge.status === 'aberta');
      const open = cardCharges.reduce((total, charge) => total + numeric(charge.cents), 0);
      const link = links.find(item => item.cardId === card.id && item.month === month);
      const linkedIds = new Set(link?.movementIds || []);
      const paid = state.movements.filter(movement => linkedIds.has(movement.id) && movement.status === 'pago').reduce((total, movement) => total + Math.max(0, numeric(movement.cents)), 0);
      const reserved = state.movements.filter(movement => linkedIds.has(movement.id) && movement.status === 'pendente').reduce((total, movement) => total + Math.max(0, numeric(movement.cents)), 0);
      const adjustments = (link?.adjustments || []).reduce((total, adjustment) => total + numeric(adjustment.cents), 0);
      const cents = Math.max(0, open + adjustments - paid - reserved);
      if (cents <= 0) continue;
      const dueDate = invoiceDueDate(month, card.dueDay);
      const daysUntilDue = daysBetween(today, dueDate);
      if (daysUntilDue <= ahead) alerts.push({ key: `card:${card.id}:${month}`, daysUntilDue, dueDate, cents, currency: 'BRL', description: `Fatura ${card.name || 'cartão'}` });
    }
  }
  return alerts.sort((a, b) => a.daysUntilDue - b.daysUntilDue || a.dueDate.localeCompare(b.dueDate));
}

export function formatDueDateStatus(daysUntilDue) {
  return daysUntilDue === 0 ? 'vence hoje' : daysUntilDue > 0 ? `vence em ${daysUntilDue} dia${daysUntilDue === 1 ? '' : 's'}` : `vencida há ${Math.abs(daysUntilDue)} dia${daysUntilDue === -1 ? '' : 's'}`;
}
