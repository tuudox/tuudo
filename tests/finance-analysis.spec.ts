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
    { id: 'pending-income', accountId: 'brl', category: 'Freelance', title: 'Projeto', date: '2026-10-08', cents: 25000, type: 'receita', status: 'pendente' },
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
  expect(report).toMatchObject({ income: 530000, expenses: 245000, accountIncome: 525000, accountExpenses: 160000, cardExpenses: 85000, dividends: 5000, pendingExpenses: 135000, pendingCardExpenses: 15000, pendingIncome: 25000, pendingNet: -110000 });
  expect(report.byCategory).toEqual([['Mercado', 125000], ['Moradia', 120000]]);
  expect(analyzeMonth(data, '2026-10', 'USD')).toMatchObject({ income: 70000, expenses: 0, cardExpenses: 0, pendingExpenses: 0, dividends: 0 });
  expect(shiftReportMonth('2026-01', -1)).toBe('2025-12');
});

test('mobile analysis header keeps its title and period controls inside the yellow hero', async ({ page }) => {
  const userId = '550e8400-e29b-41d4-a716-446655440020';
  await page.addInitScript(id => localStorage.setItem('tuudo.auth.v1', JSON.stringify({ access_token: 'test.test.test', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'test-refresh', user: { id, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, created_at: '2026-10-17T12:00:00.000Z' } })), userId);
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = { imported: true, balanceDate: '2026-10-17', accounts: [{ id: 'brl', name: 'Conta BRL', currency: 'BRL', balance: 100000 }], movements: [], transfers: [], cards: [], charges: [], invoiceLinks: [], investments: [], investmentOperations: [] };
  await page.route('**/rest/v1/finance_snapshots**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ state: snapshot, schema_version: 1, updated_at: '2026-10-17T12:00:00.000Z' }) }));
  await page.route('**/rest/v1/category_budgets**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto('/financas');
  await page.locator('.finance-mobile-menu summary').click();
  await page.locator('.finance-mobile-menu-list').getByRole('button', { name: 'Análises' }).click();
  const hero = page.locator('.reports-hero');
  await expect(page.getByRole('heading', { name: 'Entenda seus movimentos' })).toBeVisible();
  const layout = await page.evaluate(() => {
    const heroElement = document.querySelector<HTMLElement>('.reports-hero')!;
    const title = heroElement.querySelector('h2')!.getBoundingClientRect();
    const period = heroElement.querySelector('.reports-hero-controls')!.getBoundingClientRect();
    const icon = heroElement.querySelector(':scope > svg')!.getBoundingClientRect();
    const cards = document.querySelector('.reports-overview')!.getBoundingClientRect();
    const frame = heroElement.getBoundingClientRect();
    return { titleBottom: title.bottom, periodBottom: period.bottom, iconBottom: icon.bottom, heroBottom: frame.bottom, cardsTop: cards.top, pageWidth: document.documentElement.scrollWidth, viewport: innerWidth };
  });
  expect(layout.titleBottom).toBeLessThan(layout.heroBottom);
  expect(layout.periodBottom).toBeLessThan(layout.heroBottom);
  expect(layout.iconBottom).toBeLessThan(layout.heroBottom);
  expect(layout.cardsTop).toBeGreaterThanOrEqual(layout.heroBottom);
  expect(layout.pageWidth).toBeLessThanOrEqual(layout.viewport);
  await expect(hero).toBeVisible();
});

test('finance summary shows NOMAD and RICO investment cash in each account currency', async ({ page }) => {
  const userId = '550e8400-e29b-41d4-a716-446655440021';
  await page.addInitScript(id => localStorage.setItem('tuudo.auth.v1', JSON.stringify({ access_token: 'test.test.test', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'test-refresh', user: { id, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, created_at: '2026-10-17T12:00:00.000Z' } })), userId);
  const snapshot = { imported: true, balanceDate: '2026-10-17', accounts: [
    { id: 'daily', name: 'Conta principal', currency: 'BRL', balance: 250000 },
    { id: 'nomad', name: 'NOMAD', currency: 'USD', balance: 12550 },
    { id: 'rico', name: 'RICO', currency: 'BRL', balance: 48000 },
  ], movements: [], transfers: [], cards: [], charges: [], invoiceLinks: [], investments: [], investmentOperations: [] };
  await page.route('**/rest/v1/finance_snapshots**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ state: snapshot, schema_version: 1, updated_at: '2026-10-17T12:00:00.000Z' }) }));
  await page.route('**/rest/v1/category_budgets**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto('/financas');
  const investmentCash = page.getByRole('region', { name: 'Saldos das contas' }).locator('.investment-cash-grid');
  await expect(investmentCash.getByText('NOMAD')).toBeVisible();
  await expect(investmentCash.getByText('US$ 125,50')).toBeVisible();
  await expect(investmentCash.getByText('RICO')).toBeVisible();
  await expect(investmentCash.getByText('R$ 480,00')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Caixa para investimentos' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Saldo projetado no fim do mês' }).locator('..')).toContainText('R$ 2.500,00');
  await expect(page.getByLabel('Conta', { exact: true }).locator('option', { hasText: 'NOMAD' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Saldo projetado no fim do mês' })).toBeVisible();
});
