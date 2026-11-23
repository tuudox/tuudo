import { invoiceOutstanding, type CardCharge, type FinanceData } from './finance-data';

export function summarizeInstallments(data: FinanceData, cardId = '') {
  const groups = new Map<string, CardCharge[]>();
  const months = new Map<string, number>();
  const settledInvoices = new Map<string, boolean>();
  let outstanding = 0;

  for (const original of data.charges) {
    if ((cardId && cardId !== original.cardId) || original.installments <= 1 || original.cents <= 0 || original.recurringId || original.refundOf) continue;
    const invoiceKey = JSON.stringify([original.cardId, original.month]);
    let settled = settledInvoices.get(invoiceKey);
    if (settled === undefined) {
      settled = invoiceOutstanding(data, original.cardId, original.month) === 0;
      settledInvoices.set(invoiceKey, settled);
    }
    const charge = settled && original.status === 'aberta' ? { ...original, status: 'paga' as const } : original;
    const key = charge.purchaseId
      ? JSON.stringify([charge.cardId, charge.purchaseId])
      : JSON.stringify([charge.id]);
    const group = groups.get(key);
    if (group) group.push(charge);
    else groups.set(key, [charge]);
    if (charge.status === 'aberta') {
      outstanding += charge.cents;
      months.set(charge.month, (months.get(charge.month) ?? 0) + charge.cents);
    }
  }

  const purchases = [...groups].map(([key, items]) => {
    const byMonth = [...items].sort((a, b) => a.month.localeCompare(b.month) || a.installment - b.installment);
    const installments = items.sort((a, b) => a.installment - b.installment || a.month.localeCompare(b.month));
    const open = byMonth.filter(item => item.status === 'aberta');
    return {
      key,
      first: installments[0],
      installments,
      paid: installments.length - open.length,
      remaining: open.length,
      total: installments.reduce((sum, item) => sum + item.cents, 0),
      outstanding: open.reduce((sum, item) => sum + item.cents, 0),
      next: open[0],
      lastMonth: byMonth.at(-1)!.month,
    };
  }).sort((a, b) =>
    Number(Boolean(b.next)) - Number(Boolean(a.next)) ||
    (a.next?.month ?? '').localeCompare(b.next?.month ?? '') ||
    b.lastMonth.localeCompare(a.lastMonth) ||
    a.first.title.localeCompare(b.first.title, 'pt-BR'));
  return { purchases, months, outstanding };
}
