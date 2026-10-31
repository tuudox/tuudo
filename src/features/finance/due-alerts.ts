import { invoiceOutstanding, type FinanceData } from './finance-data';
import { saveEntry } from './entry-actions';

export type DueAlert = {
  id: string;
  kind: 'account' | 'card';
  title: string;
  detail: string;
  dueDate: string;
  daysUntilDue: number;
  cents: number;
  currency: string;
  accountId?: string;
  movementId?: string;
  cardId?: string;
  cardMonth?: string;
};

const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function invoiceDueDate(month: string, dueDay: number) {
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();
  return dateKey(new Date(year, monthNumber - 1, Math.min(dueDay, lastDay)));
}

function daysBetween(today: string, dueDate: string) {
  const utc = (value: string) => {
    const [year, month, day] = value.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((utc(dueDate) - utc(today)) / 86_400_000);
}

export function buildDueAlerts(data: FinanceData, today: string, currency: string, accountIds: Set<string>, horizonDays = 14, excludedAccountIds: ReadonlySet<string> = new Set(), excludedCardIds: ReadonlySet<string> = new Set()): DueAlert[] {
  const alerts: DueAlert[] = [];
  const linkedPaymentIds = new Set((data.invoiceLinks || []).flatMap(link => link.movementIds));

  for (const movement of data.movements) {
    if (movement.type !== 'despesa' || movement.status !== 'pendente' || movement.cents <= 0 || linkedPaymentIds.has(movement.id)) continue;
    const account = data.accounts.find(item => item.id === movement.accountId);
    if (!account || account.currency !== currency || !accountIds.has(account.id) || excludedAccountIds.has(account.id)) continue;
    const daysUntilDue = daysBetween(today, movement.date);
    if (daysUntilDue > horizonDays) continue;
    alerts.push({ id: `movement:${movement.id}`, kind: 'account', title: movement.title, detail: account.name, dueDate: movement.date, daysUntilDue, cents: movement.cents, currency: account.currency, accountId: account.id, movementId: movement.id });
  }

  if (currency === 'BRL') {
    for (const card of data.cards) {
      if (excludedCardIds.has(card.id)) continue;
      const months = new Set(data.charges.filter(charge => charge.cardId === card.id && charge.status === 'aberta').map(charge => charge.month));
      for (const month of months) {
        const outstanding = invoiceOutstanding(data, card.id, month);
        const link = data.invoiceLinks?.find(item => item.cardId === card.id && item.month === month);
        const reserved = data.movements.filter(movement => link?.movementIds.includes(movement.id) && movement.status === 'pendente').reduce((total, movement) => total + movement.cents, 0);
        const cents = Math.max(0, outstanding - reserved);
        if (!cents) continue;
        const dueDate = invoiceDueDate(month, card.dueDay);
        const daysUntilDue = daysBetween(today, dueDate);
        if (daysUntilDue > horizonDays) continue;
        const paymentAccount = data.accounts.find(account => account.id === (link?.accountId || card.defaultAccountId));
        if (accountIds.size && paymentAccount && !accountIds.has(paymentAccount.id)) continue;
        alerts.push({ id: `card:${card.id}:${month}`, kind: 'card', title: `Fatura ${card.name}`, detail: paymentAccount ? `Pagamento por ${paymentAccount.name}` : 'Conta de pagamento não definida', dueDate, daysUntilDue, cents, currency: 'BRL', accountId: paymentAccount?.id, cardMonth: month, cardId: card.id });
      }
    }
  }

  return alerts.sort((a, b) => a.daysUntilDue - b.daysUntilDue || a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title, 'pt-BR'));
}

export function dueStatus(daysUntilDue: number) {
  if (daysUntilDue < 0) return `Vencida há ${Math.abs(daysUntilDue)} ${Math.abs(daysUntilDue) === 1 ? 'dia' : 'dias'}`;
  if (daysUntilDue === 0) return 'Vence hoje';
  return `Vence em ${daysUntilDue} ${daysUntilDue === 1 ? 'dia' : 'dias'}`;
}

export function confirmDueBillPayment(data: FinanceData, movementId: string): FinanceData {
  const movement = data.movements.find(item => item.id === movementId);
  if (!movement || movement.type !== 'despesa' || movement.status !== 'pendente') throw new Error('Esta conta já foi atualizada ou não está disponível.');
  return saveEntry(data, { ...movement, type: 'despesa', toId: '', status: 'pago' });
}
