export async function claimTelegramBudgetAlerts(admin, userId, month) {
  const monthDate = `${month}-01`;
  const [preference, snapshot, budgets] = await Promise.all([
    admin.from('finance_notification_preferences').select('budget_telegram_enabled,budget_alert_threshold').eq('user_id', userId).maybeSingle(),
    admin.from('finance_snapshots').select('state').eq('user_id', userId).maybeSingle(),
    admin.from('category_budgets').select('currency,category,limit_cents').eq('user_id', userId).eq('month', monthDate).gt('limit_cents', 0),
  ]);
  if (preference.error || snapshot.error || budgets.error) throw new Error('telegram_budget_data_read_failed');
  if (!preference.data?.budget_telegram_enabled || !snapshot.data?.state) return [];
  const state = snapshot.data.state;
  const threshold = [80, 90, 100].includes(Number(preference.data.budget_alert_threshold)) ? Number(preference.data.budget_alert_threshold) : 80;
  const accounts = Array.isArray(state.accounts) ? state.accounts : [];
  const linked = new Set((Array.isArray(state.invoiceLinks) ? state.invoiceLinks : []).flatMap(item => Array.isArray(item.movementIds) ? item.movementIds : []));
  const totals = new Map();
  const add = (currency, category, cents) => {
    const key = `${currency}|${category}`;
    totals.set(key, (totals.get(key) || 0) + Math.max(0, Number(cents) || 0));
  };
  for (const item of Array.isArray(state.movements) ? state.movements : []) {
    const account = accounts.find(row => row.id === item.accountId);
    if (item.type === 'despesa' && String(item.date || '').startsWith(month) && account && !linked.has(item.id)) add(account.currency || 'BRL', String(item.category || 'Sem categoria'), item.cents);
  }
  if (Array.isArray(state.charges)) for (const item of state.charges) if (item.month === month) add('BRL', String(item.category || 'Sem categoria'), item.cents);
  const alerts = [];
  for (const budget of budgets.data || []) {
    const limit = Number(budget.limit_cents) || 0;
    const spent = totals.get(`${budget.currency}|${budget.category}`) || 0;
    const percent = Math.floor(spent * 100 / Math.max(1, limit));
    if (limit <= 0 || percent < threshold) continue;
    const claim = await admin.from('telegram_budget_alert_deliveries').insert({ user_id: userId, month: monthDate, currency: budget.currency, category: budget.category });
    if (claim.error) {
      if (claim.error.code === '23505') continue;
      throw new Error('telegram_budget_claim_failed');
    }
    alerts.push({ month: monthDate, currency: budget.currency, category: budget.category, limit, spent, percent });
  }
  return alerts;
}

export async function releaseTelegramBudgetAlerts(admin, userId, alerts) {
  for (const alert of alerts) await admin.from('telegram_budget_alert_deliveries').delete().eq('user_id', userId).eq('month', alert.month).eq('currency', alert.currency).eq('category', alert.category);
}

export function formatTelegramBudgetAlerts(alerts) {
  return alerts.map(alert => {
    const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: alert.currency }).format(alert.spent / 100);
    const limit = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: alert.currency }).format(alert.limit / 100);
    const category = String(alert.category).replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]);
    return `• ${category}: ${money} de ${limit} (${alert.percent}%)`;
  }).join('\n');
}
