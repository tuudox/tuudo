import type { CardCharge } from './finance-data';

export function summarizeInstallments(charges: CardCharge[]) {
  const groups = new Map<string, CardCharge[]>();
  const months = new Map<string, number>();
  let outstanding = 0;

  for (const charge of charges) {
    if (charge.installments <= 1 || charge.cents <= 0 || charge.recurringId || charge.refundOf) continue;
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
