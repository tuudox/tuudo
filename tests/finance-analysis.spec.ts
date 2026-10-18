import { test, expect } from '@playwright/test';
import type { FinanceData } from '../src/features/finance/finance-data';
import { analyzeMonth, shiftReportMonth } from '../src/features/finance/reports-data';

const data: FinanceData = {
  imported: true,
  balanceDate: '2026-10-01',
  accounts: [
    { id: 'brl', name: 'Conta BRL', currency: 'BRL', balance: 0 },
    { id: 'usd', name: 'Conta USD', currency: 'USD', balance: 0 },
  ],
  movements: [
    { id: 'income', accountId: 'brl', category: 'Salário', title: 'Salário', date: '2026-10-02', cents: 500000, type: 'receita', status: 'pago' },
    { id: 'cash', accountId: 'brl', category: 'Mercado', title: 'Mercado', date: '2026-10-03', cents: 40000, type: 'despesa', status: 'pago' },
    { id: 'invoice-payment', accountId: 'brl', category: 'Fatura', title: 'Pagamento da fatura', date: '2026-10-05', cents: 10000, type: 'despesa', status: 'pago' },
    { id: 'pending', accountId: 'brl', category: 'Moradia', title: 'Aluguel', date: '2026-10-07', cents: 120000, type: 'despesa', status: 'pendente' },
    { id: 'dollar-income', accountId: 'usd', category: 'Receita USD', title: 'Pagamento', date: '2026-10-08', cents: 70000, type: 'receita', status: 'pago' },
  ],
  transfers: [],
  cards: [{ id: 'card', name: 'Cartão', bank: 'Banco', limit: 0, closingDay: 10, dueDay: 15, active: true }],
  charges: [
    { id: 'card-purchase', cardId: 'card', title: 'Compra', category: 'Mercado', date: '2026-10-04', month: '2026-10', installment: 1, installments: 1, cents: 60000, status: 'paga' },
    { id: 'card-refund', cardId: 'card', title: 'Estorno', category: 'Mercado', date: '2026-10-06', month: '2026-10', installment: 1, installments: 1, cents: -5000, status: 'aberta', refundOf: 'card-purchase' },
    { id: 'card-open', cardId: 'card', title: 'Compra em aberto', category: 'Mercado', date: '2026-10-07', month: '2026-10', installment: 1, installments: 1, cents: 30000, status: 'aberta' },
  ],
  invoiceLinks: [{ cardId: 'card', month: '2026-10', accountId: 'brl', movementIds: ['invoice-payment'] }],
  investments: [],
  investmentOperations: [
    { id: 'dividend', kind: 'dividendo', date: '2026-10-09', broker: 'RICO', ticker: 'ABCD11', name: 'Fundo', assetType: 'FII', quantity: 0, amountCents: 5000, feeCents: 0, currency: 'BRL', fxRateToBrl: 1, dividendType: 'rendimento' },
  ],
};

test('financial analysis separates currencies, counts card purchases once and reports pending values', () => {
  const report = analyzeMonth(data, '2026-10', 'BRL');
  expect(report).toMatchObject({ income: 505000, expenses: 245000, accountIncome: 500000, accountExpenses: 160000, cardExpenses: 85000, dividends: 5000, pendingExpenses: 135000, pendingCardExpenses: 15000 });
  expect(report.byCategory).toEqual([['Mercado', 125000], ['Moradia', 120000]]);
  expect(analyzeMonth(data, '2026-10', 'USD')).toMatchObject({ income: 70000, expenses: 0, cardExpenses: 0, pendingExpenses: 0, dividends: 0 });
  expect(shiftReportMonth('2026-01', -1)).toBe('2025-12');
});
