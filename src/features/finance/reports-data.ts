import { invoiceOutstanding, type FinanceData } from './finance-data';
import { investmentOperationBrl } from './investment-actions';
import {isReimbursableExpense,isReimbursementIncome} from './reimbursements';
import { capitalizePtBr } from '../../lib/pt-br-format';

export type ReportMonth = {
  month: string;
  income: number;
  expenses: number;
  accountIncome: number;
  accountExpenses: number;
  cardExpenses: number;
  dividends: number;
  investmentBuys: number;
  investmentSales: number;
  pendingExpenses: number;
  pendingCardExpenses: number;
  pendingIncome: number;
  reimbursementReceived:number;
  reimbursementPending:number;
  reimbursableExpenses:number;
  pendingNet: number;
  byCategory: [string, number][];
};

export type DailyExpenseEntry = { id: string; title: string; category: string; date: string; cents: number; source: 'Conta' | 'Cartão' };
export type DailyExpense = { date: string; cents: number; entries: DailyExpenseEntry[] };

export function dailyExpenses(data: FinanceData, month: string, currency: string): DailyExpense[] {
  const accountIds = new Set(data.accounts.filter(account => account.currency === currency).map(account => account.id));
  const linkedInvoicePayments = new Set((data.invoiceLinks || []).flatMap(link => link.movementIds));
  const days = new Map<string, DailyExpense>();
  const add = (entry: DailyExpenseEntry) => {
    if (!entry.date.startsWith(month)) return;
    const day = days.get(entry.date) || { date: entry.date, cents: 0, entries: [] };
    day.cents += entry.cents;
    day.entries.push(entry);
    days.set(entry.date, day);
  };

  for (const movement of data.movements) {
    if (movement.type !== 'despesa' || !accountIds.has(movement.accountId) || linkedInvoicePayments.has(movement.id)) continue;
    add({ id: `movement:${movement.id}`, title: movement.title, category: movement.category, date: movement.date, cents: movement.cents, source: 'Conta' });
  }
  if (currency === 'BRL') {
    for (const charge of data.charges) {
      add({ id: `charge:${charge.id}`, title: charge.title, category: charge.category, date: charge.date, cents: charge.cents, source: 'Cartão' });
    }
  }
  return [...days.values()].map(day => ({ ...day, entries: day.entries.sort((a, b) => Math.abs(b.cents) - Math.abs(a.cents)) }));
}

export function budgetSpendingByCategory(data: FinanceData, month: string, currency: string) {
  const linkedInvoicePayments = new Set((data.invoiceLinks || []).flatMap(link => link.movementIds));
  const accountIds = new Set(data.accounts.filter(account => account.currency === currency).map(account => account.id));
  const totals = new Map<string, number>();
  const add = (category: string, cents: number) => totals.set(category, (totals.get(category) || 0) + cents);
  data.movements
    .filter(item => item.type === 'despesa' && !isReimbursableExpense(item) && item.date.startsWith(month) && accountIds.has(item.accountId) && !linkedInvoicePayments.has(item.id))
    .forEach(item => add(item.category, item.cents));
  if (currency === 'BRL') data.charges.filter(item => item.month === month&&!isReimbursableExpense(item)).forEach(item => add(item.category, item.cents));
  return totals;
}

export function currentSaoPauloMonth(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' }).formatToParts(date);
  return `${parts.find(part => part.type === 'year')?.value}-${parts.find(part => part.type === 'month')?.value}`;
}

export function shiftReportMonth(month: string, delta: number) {
  const date = new Date(`${month}-15T12:00:00`);
  date.setMonth(date.getMonth() + delta);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function monthlyFlowTotals(data: FinanceData, month: string, currency: string, accountIds: Set<string>) {
  const linkedInvoicePayments = new Set((data.invoiceLinks || []).flatMap(link => link.movementIds));
  const selectedAccountIds = new Set(data.accounts.filter(account => account.currency === currency && accountIds.has(account.id)).map(account => account.id));
  const movements = data.movements.filter(item => item.date.startsWith(month) && selectedAccountIds.has(item.accountId));
  const income = movements.filter(item => item.type === 'receita').reduce((sum, item) => sum + item.cents, 0);
  const accountExpenses = movements.filter(item => item.type === 'despesa' && !linkedInvoicePayments.has(item.id)).reduce((sum, item) => sum + item.cents, 0);
  if (currency !== 'BRL') return { income, expenses: accountExpenses };

  const invoiceLinks = (data.invoiceLinks || []).filter(link => link.month === month && selectedAccountIds.has(link.accountId));
  const cardIds = new Set(data.cards.filter(card => {
    const invoiceAccount = (data.invoiceLinks || []).find(link => link.cardId === card.id && link.month === month)?.accountId || card.defaultAccountId;
    return selectedAccountIds.has(invoiceAccount || '');
  }).map(card => card.id));
  const cardExpenses = data.charges.filter(charge => charge.month === month && cardIds.has(charge.cardId)).reduce((sum, charge) => sum + charge.cents, 0);
  const adjustments = invoiceLinks.flatMap(link => link.adjustments || []).reduce((sum, adjustment) => sum + adjustment.cents, 0);
  return { income, expenses: accountExpenses + cardExpenses + adjustments };
}

export function analyzeMonth(data: FinanceData, month: string, currency: string): ReportMonth {
  const accountIds = new Set(data.accounts.filter(account => account.currency === currency).map(account => account.id));
  const linkedInvoicePayments = new Set((data.invoiceLinks || []).flatMap(link => link.movementIds));
  const movements = data.movements.filter(item => item.date.startsWith(month) && accountIds.has(item.accountId) && !linkedInvoicePayments.has(item.id));
  const accountIncome = movements.filter(item => item.type === 'receita'&&!isReimbursementIncome(item)).reduce((sum, item) => sum + item.cents, 0);
  const accountReimbursements=movements.filter(item=>isReimbursementIncome(item));
  const reimbursementReceived=accountReimbursements.filter(item=>item.status==='pago').reduce((sum,item)=>sum+item.cents,0);
  const reimbursementPending=accountReimbursements.filter(item=>item.status==='pendente').reduce((sum,item)=>sum+item.cents,0);
  const accountExpenses = movements.filter(item => item.type === 'despesa'&&!isReimbursableExpense(item)).reduce((sum, item) => sum + item.cents, 0);
  const accountPendingExpenses = movements.filter(item => item.type === 'despesa' && !isReimbursableExpense(item) && item.status === 'pendente').reduce((sum, item) => sum + item.cents, 0);
  const reimbursableAccountExpenses=movements.filter(item=>item.type==='despesa'&&isReimbursableExpense(item)).reduce((sum,item)=>sum+item.cents,0);
  const pendingIncome = movements.filter(item => item.type === 'receita' && item.status === 'pendente').reduce((sum, item) => sum + item.cents, 0);

  // Card purchases belong to the invoice month. Invoice payments are excluded above,
  // so the same expense never appears once as a purchase and again as a bank payment.
  const invoiceLinks = (data.invoiceLinks || []).filter(link => link.month === month);
  const adjustments = currency === 'BRL' ? invoiceLinks.flatMap(link => link.adjustments || []).reduce((sum, item) => sum + item.cents, 0) : 0;
  const cardExpenses = currency === 'BRL'
    ? data.charges.filter(item => item.month === month&&!isReimbursableExpense(item)).reduce((sum, item) => sum + item.cents, 0) + adjustments
    : 0;
  const reimbursableCardExpenses=currency==='BRL'?data.charges.filter(item=>item.month===month&&isReimbursableExpense(item)).reduce((sum,item)=>sum+item.cents,0):0;
  const pendingCardExpenses = currency === 'BRL'
    ? [...new Set(data.charges.filter(item => item.month === month).map(item => item.cardId))].reduce((sum, cardId) => sum + invoiceOutstanding(data, cardId, month), 0)
    : 0;
  const pendingExpenses = accountPendingExpenses + pendingCardExpenses;
  const categoryTotals = new Map<string, number>();
  movements.filter(item => item.type === 'despesa'&&!isReimbursableExpense(item)).forEach(item => categoryTotals.set(item.category, (categoryTotals.get(item.category) || 0) + item.cents));
  if (currency === 'BRL') data.charges.filter(item => item.month === month&&!isReimbursableExpense(item)).forEach(item => categoryTotals.set(item.category, (categoryTotals.get(item.category) || 0) + item.cents));
  if (adjustments) categoryTotals.set('Ajuste de fatura', (categoryTotals.get('Ajuste de fatura') || 0) + adjustments);

  const investmentOperations = (data.investmentOperations || []).filter(item => item.date.startsWith(month));
  const dividends = currency === 'BRL' ? investmentOperations.filter(item => item.kind === 'dividendo').reduce((sum, item) => sum + investmentOperationBrl(item), 0) : 0;
  const investmentBuys = currency === 'BRL' ? investmentOperations.filter(item => item.kind === 'compra').reduce((sum, item) => sum + investmentOperationBrl(item), 0) : 0;
  const investmentSales = currency === 'BRL' ? investmentOperations.filter(item => item.kind === 'venda').reduce((sum, item) => sum + investmentOperationBrl(item), 0) : 0;
  return {
    month,
    income: accountIncome + dividends,
    expenses: accountExpenses + cardExpenses,
    accountIncome,
    accountExpenses,
    cardExpenses,
    dividends,
    investmentBuys,
    investmentSales,
    pendingExpenses,
    pendingCardExpenses,
    pendingIncome,
    reimbursementReceived,
    reimbursementPending,
    reimbursableExpenses:reimbursableAccountExpenses+reimbursableCardExpenses,
    pendingNet: pendingIncome - pendingExpenses,
    byCategory: [...categoryTotals.entries()].sort((a, b) => b[1] - a[1]),
  };
}

export function monthLabel(month: string, options: Intl.DateTimeFormatOptions = { month: 'long' }) {
  return capitalizePtBr(new Intl.DateTimeFormat('pt-BR', options).format(new Date(`${month}-15T12:00:00`)));
}
