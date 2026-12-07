import { test, expect } from '@playwright/test';
import type { FinanceData } from '../src/features/finance/finance-data';
import { analyzeMonth, budgetSpendingByCategory, currentSaoPauloMonth, monthlyFlowTotals, shiftReportMonth } from '../src/features/finance/reports-data';
import { buildDueAlerts, confirmDueBillPayment, dueStatus } from '../src/features/finance/due-alerts';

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

test('monthly chart totals include received and pending flows and count card purchases once', () => {
  expect(monthlyFlowTotals(data, '2026-10', 'BRL', new Set(['brl']))).toEqual({ income: 525000, expenses: 245000 });
  expect(monthlyFlowTotals(data, '2026-10', 'USD', new Set(['usd']))).toEqual({ income: 70000, expenses: 0 });
  expect(monthlyFlowTotals(data, '2026-10', 'BRL', new Set(['usd']))).toEqual({ income: 0, expenses: 0 });
  const withOverdue = { ...data, movements: [...data.movements, { ...data.movements[3], id: 'overdue', date: '2026-09-30' }] };
  expect(monthlyFlowTotals(withOverdue, '2026-10', 'BRL', new Set(['brl']))).toEqual({ income: 525000, expenses: 245000 });
});

test('budgets count paid card purchases and refunds once while excluding linked invoice payments', () => {
  expect(Object.fromEntries(budgetSpendingByCategory(data, '2026-10', 'BRL'))).toEqual({ Mercado: 125000, Moradia: 120000 });
  const mixedCurrency = { ...data, movements: [...data.movements, { id: 'usd-expense', accountId: 'usd', title: 'Compra USD', category: 'Mercado', date: '2026-10-10', cents: 9000, type: 'despesa' as const, status: 'pago' as const }] };
  expect(Object.fromEntries(budgetSpendingByCategory(mixedCurrency, '2026-10', 'USD'))).toEqual({ Mercado: 9000 });
});

test('finance month uses the current Sao Paulo date across UTC month boundaries', () => {
  expect(currentSaoPauloMonth(new Date('2026-11-01T02:00:00.000Z'))).toBe('2026-10');
  expect(currentSaoPauloMonth(new Date('2026-11-01T03:00:00.000Z'))).toBe('2026-11');
});

test('mobile analysis header keeps its title and period controls inside the yellow hero', async ({ page }) => {
  const userId = '550e8400-e29b-41d4-a716-446655440020';
  await page.addInitScript(id => localStorage.setItem('tuudo.auth.v1', JSON.stringify({ access_token: 'test.test.test', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'test-refresh', user: { id, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, created_at: '2026-10-17T12:00:00.000Z' } })), userId);
  await page.setViewportSize({ width: 390, height: 844 });
  const snapshot = { imported: true, balanceDate: '2026-10-17', accounts: [{ id: 'brl', name: 'Conta BRL', currency: 'BRL', balance: 100000 }], movements: [], transfers: [], cards: [], charges: [], invoiceLinks: [], investments: [], investmentOperations: [] };
  await page.route('**/rest/v1/finance_snapshots**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ state: snapshot, schema_version: 1, updated_at: '2026-10-17T12:00:00.000Z' }) }));
  await page.route('**/rest/v1/category_budgets**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto('/financas');
  await expect(page.getByRole('status').filter({ hasText: 'Dados sincronizados em 17/10/2026' })).toContainText('dados desatualizados');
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

test('investment history filters older operations before applying the display limit', async ({ page }) => {
  const userId = '550e8400-e29b-41d4-a716-446655440022';
  await page.addInitScript(id => localStorage.setItem('tuudo.auth.v1', JSON.stringify({ access_token: 'test.test.test', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'test-refresh', user: { id, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, created_at: '2026-10-17T12:00:00.000Z' } })), userId);
  const dividend = data.investmentOperations![0];
  const snapshot = {
    ...data,
    investmentOperations: Array.from({ length: 25 }, (_, index) => ({
      ...dividend,
      id: String(index),
      date: '2026-10-' + String(index + 1).padStart(2, '0'),
      amountCents: (index + 1) ** 4,
      ...(index === 0 ? { kind: 'compra', quantity: 1 } : {}),
      ...(index === 10 ? { ticker: 'abcd11', broker: 'Outra corretora' } : {}),
      ...(index === 23 ? { kind: 'venda', quantity: 0.5 } : {}),
      ...(index === 24 ? { ticker: 'OUTRO' } : {}),
    })),
  };
  await page.route('**/rest/v1/finance_snapshots**', route => route.fulfill({ json: { state: snapshot, schema_version: 1, updated_at: '2026-10-17T12:00:00.000Z' } }));
  await page.route('**/rest/v1/category_budgets**', route => route.fulfill({ json: [] }));
  await page.route('**/functions/v1/investment-quotes**', route => route.fulfill({ json: { quotes: [] } }));
  await page.goto('/financas');
  await page.getByRole('navigation', { name: 'Visões financeiras' }).getByRole('button', { name: 'Patrimônio' }).click();
  const history = page.locator('.investment-operations-panel');
  const rows = history.locator('article');
  await expect(rows).toHaveCount(20);
  await history.getByRole('button', { name: 'Compras' }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('01/10/2026');
  await history.getByRole('button', { name: 'Dividendos' }).click();
  await history.getByLabel('Data final').fill('2026-10-03');
  await expect(rows).toHaveCount(2);
  await history.getByLabel('Data inicial').fill('2026-10-04');
  await expect(history.getByRole('alert')).toBeVisible();
  await history.getByRole('button', { name: 'Limpar filtros' }).click();
  await history.getByLabel('Exibir').selectOption('all');
  await expect(history.getByText('25 de 25 operações')).toBeVisible();
  await expect(rows.last()).toContainText('01/10/2026');
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 844 });
    const layout = await rows.evaluateAll(elements => ({
      valueEdges: elements.map(row => row.querySelector('strong')!.getBoundingClientRect().right),
      actionEdges: elements.map(row => row.querySelector('.investment-operation-actions')!.getBoundingClientRect().right),
      pageWidth: document.documentElement.scrollWidth,
    }));
    expect(new Set(layout.valueEdges).size).toBe(1);
    expect(new Set(layout.actionEdges).size).toBe(1);
    expect(layout.pageWidth).toBeLessThanOrEqual(width);
  }
  await history.getByRole('button', { name: 'Dividendos' }).click();
  const asset = page.getByRole('button', { name: 'Ver histórico de ABCD11 · Fundo' });
  await asset.click();
  const dialog = page.getByRole('dialog', { name: 'ABCD11 · Fundo' });
  const assetRows = dialog.locator('article');
  await expect(assetRows).toHaveCount(24);
  await expect(assetRows.first()).toContainText('Venda');
  await expect(assetRows.last()).toContainText('Compra');
  await expect(assetRows.last()).toContainText('01/10/2026');
  await expect(dialog.getByText('Rendimento · RICO').first()).toBeVisible();
  await expect(dialog.getByText('Rendimento · Outra corretora')).toBeVisible();
  await expect(dialog).not.toContainText('OUTRO');
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const layout = await dialog.evaluate(element => ({
      width: element.clientWidth,
      scrollWidth: element.scrollWidth,
      valueEdges: [...element.querySelectorAll('article > strong')].map(value=>value.getBoundingClientRect().right),
    }));
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.width);
    expect(new Set(layout.valueEdges).size).toBe(1);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(asset).toBeFocused();
});

const dueData: FinanceData = {
  imported: true,
  balanceDate: '2026-10-01',
  accounts: [
    { id: 'checking', name: 'Conta principal', currency: 'BRL', balance: 100000 },
    { id: 'dollar', name: 'Conta em dólar', currency: 'USD', balance: 10000 },
  ],
  movements: [
    { id: 'overdue', accountId: 'checking', title: 'Aluguel', category: 'Moradia', date: '2026-10-17', cents: 120000, type: 'despesa', status: 'pendente' },
    { id: 'today', accountId: 'checking', title: 'Internet', category: 'Casa', date: '2026-10-18', cents: 12000, type: 'despesa', status: 'pendente' },
    { id: 'within-horizon', accountId: 'checking', title: 'Energia', category: 'Casa', date: '2026-11-01', cents: 18000, type: 'despesa', status: 'pendente' },
    { id: 'outside-horizon', accountId: 'checking', title: 'Seguro', category: 'Casa', date: '2026-11-02', cents: 20000, type: 'despesa', status: 'pendente' },
    { id: 'already-paid', accountId: 'checking', title: 'Pago', category: 'Casa', date: '2026-10-18', cents: 5000, type: 'despesa', status: 'pago' },
    { id: 'reserved-payment', accountId: 'checking', title: 'Pagamento da fatura', category: 'Fatura', date: '2026-10-18', cents: 4000, type: 'despesa', status: 'pendente' },
  ],
  transfers: [],
  cards: [{ id: 'card', name: 'Cartão Azul', bank: 'Banco', limit: 500000, closingDay: 10, dueDay: 9, active: true, defaultAccountId: 'checking' }],
  charges: [
    { id: 'open-charge', cardId: 'card', title: 'Compra parcelada', category: 'Casa', date: '2026-10-02', month: '2026-10', installment: 1, installments: 1, cents: 10000, status: 'aberta' },
    { id: 'paid-charge', cardId: 'card', title: 'Compra já paga', category: 'Casa', date: '2026-10-02', month: '2026-09', installment: 1, installments: 1, cents: 30000, status: 'paga' },
  ],
  invoiceLinks: [{ cardId: 'card', month: '2026-10', accountId: 'checking', movementIds: ['reserved-payment'] }],
  investments: [], investmentOperations: [],
};

test('due alerts include overdue and next 14 days, skip paid/reserved values, and avoid counting a card payment twice', () => {
  const alerts = buildDueAlerts(dueData, '2026-10-18', 'BRL', new Set(['checking']));
  expect(alerts.map(alert => [alert.title, alert.daysUntilDue, alert.cents])).toEqual([
    ['Fatura Cartão Azul', -9, 6000],
    ['Aluguel', -1, 120000],
    ['Internet', 0, 12000],
    ['Energia', 14, 18000],
  ]);
  expect(buildDueAlerts(dueData, '2026-10-18', 'USD', new Set(['dollar']))).toEqual([]);
  expect(dueStatus(-1)).toBe('Vencida há 1 dia');
  expect(dueStatus(0)).toBe('Vence hoje');
  expect(dueStatus(14)).toBe('Vence em 14 dias');
  expect(buildDueAlerts(dueData, '2026-10-18', 'BRL', new Set(['checking']), 30, new Set(['checking'])).map(alert => alert.kind)).toEqual(['card']);
  expect(buildDueAlerts(dueData, '2026-10-18', 'BRL', new Set(['checking']), 30, new Set(), new Set(['card'])).map(alert => alert.kind)).toEqual(['account', 'account', 'account', 'account']);
});

test('due alert settings filter accounts and cards and persist after reload', async ({ page }) => {
  const userId = '550e8400-e29b-41d4-a716-446655440034';
  await page.addInitScript(id => localStorage.setItem('tuudo.auth.v1', JSON.stringify({ access_token: 'test.test.test', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'test-refresh', user: { id, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, created_at: '2026-10-17T12:00:00.000Z' } })), userId);
  await page.clock.install({ time: new Date('2026-10-18T12:00:00-03:00') });
  const snapshot = { imported: true, balanceDate: '2026-10-17', accounts: [{ id: 'checking', name: 'Conta principal', currency: 'BRL', balance: 100000 }], movements: [{ id: 'rent', accountId: 'checking', title: 'Aluguel', category: 'Moradia', date: '2026-10-17', cents: 120000, type: 'despesa', status: 'pendente' }], transfers: [], cards: [{ id: 'card', name: 'Cartão Azul', bank: 'Banco', limit: 500000, closingDay: 10, dueDay: 20, active: true, defaultAccountId: 'checking' }], charges: [{ id: 'charge', cardId: 'card', title: 'Compra', category: 'Casa', date: '2026-10-02', month: '2026-10', installment: 1, installments: 1, cents: 10000, status: 'aberta' }], invoiceLinks: [], investments: [], investmentOperations: [] };
  await page.route('**/rest/v1/finance_snapshots**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ state: snapshot, schema_version: 1, updated_at: '2026-10-17T12:00:00.000Z' }) }));
  await page.route('**/rest/v1/category_budgets**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto('/financas');
  const panel = page.getByRole('region', { name: 'Contas e faturas a vencer' });
  await expect(panel).toContainText('Aluguel');
  const list = panel.locator('.due-alerts-list');
  await expect(list.locator('li')).toHaveCount(2);
  for (const width of [1280, 1024, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const rows = await list.locator('li').evaluateAll(items => items.map(row => {
      const bounds = row.getBoundingClientRect();
      const date = row.querySelector('.due-alerts-date')!.getBoundingClientRect();
      const amount = row.querySelector('.due-alerts-amount')!.getBoundingClientRect();
      const pay = row.querySelector('.due-alerts-pay')!.getBoundingClientRect();
      const open = row.querySelector('.due-alerts-open')!.getBoundingClientRect();
      return { date: date.left, amount: amount.right, pay: pay.left, payWidth: pay.width, open: open.left, fits: open.right <= bounds.right && pay.right <= open.left };
    }));
    expect(rows[0]).toEqual(rows[1]);
    expect(rows[0].fits).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.getByRole('button', { name: 'Configurar' }).click();
  await page.getByLabel('Antecedência dos lembretes').selectOption('3');
  await page.getByRole('checkbox', { name: 'Conta principal' }).uncheck();
  await page.getByRole('checkbox', { name: 'Cartão Azul' }).uncheck();
  await expect(panel).toContainText('Tudo em dia');
  await page.reload();
  await page.getByRole('button', { name: 'Configurar' }).click();
  await expect(page.getByLabel('Antecedência dos lembretes')).toHaveValue('3');
  await expect(page.getByRole('checkbox', { name: 'Conta principal' })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Cartão Azul' })).not.toBeChecked();
  await expect(panel).toContainText('Tudo em dia');
});

test('due alert settings load from the signed-in account on another device', async ({ page }) => {
  const userId = '550e8400-e29b-41d4-a716-446655440035';
  await page.addInitScript(id => localStorage.setItem('tuudo.auth.v1', JSON.stringify({ access_token: 'test.test.test', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'test-refresh', user: { id, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, created_at: '2026-10-17T12:00:00.000Z' } })), userId);
  await page.clock.install({ time: new Date('2026-10-18T12:00:00-03:00') });
  const snapshot = { imported: true, balanceDate: '2026-10-17', accounts: [{ id: 'checking', name: 'Conta principal', currency: 'BRL', balance: 100000 }], movements: [{ id: 'rent', accountId: 'checking', title: 'Aluguel', category: 'Moradia', date: '2026-10-17', cents: 120000, type: 'despesa', status: 'pendente' }], transfers: [], cards: [{ id: 'card', name: 'Cartão Azul', bank: 'Banco', limit: 500000, closingDay: 10, dueDay: 20, active: true, defaultAccountId: 'checking' }], charges: [{ id: 'charge', cardId: 'card', title: 'Compra', category: 'Casa', date: '2026-10-02', month: '2026-10', installment: 1, installments: 1, cents: 10000, status: 'aberta' }], invoiceLinks: [], investments: [], investmentOperations: [] };
  await page.route('**/rest/v1/finance_snapshots**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ state: snapshot, schema_version: 1, updated_at: '2026-10-17T12:00:00.000Z' }) }));
  await page.route('**/rest/v1/category_budgets**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.route('**/rest/v1/finance_notification_preferences**', route => route.request().method() === 'GET'
    ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user_id: userId, days_ahead: 7, excluded_account_ids: ['checking'], excluded_card_ids: ['card'] }) })
    : route.fulfill({ status: 204, body: '' }));
  await page.goto('/financas');
  const panel = page.getByRole('region', { name: 'Contas e faturas a vencer' });
  await page.getByRole('button', { name: 'Configurar' }).click();
  await expect(page.getByLabel('Antecedência dos lembretes')).toHaveValue('7');
  await expect(page.getByRole('checkbox', { name: 'Conta principal' })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Cartão Azul' })).not.toBeChecked();
  await expect(panel).toContainText('Ative as notificações em cada dispositivo');
});

test('confirming an account bill marks it paid and debits the account exactly once', () => {
  const next = confirmDueBillPayment(dueData, 'today');
  expect(next.movements.find(item => item.id === 'today')?.status).toBe('pago');
  expect(next.accounts.find(item => item.id === 'checking')?.balance).toBe(88000);
  expect(() => confirmDueBillPayment(next, 'today')).toThrow('Esta conta já foi atualizada');
});

test('finance screen opens the selected card invoice from a due alert', async ({ page }) => {
  const userId = '550e8400-e29b-41d4-a716-446655440030';
  await page.addInitScript(id => localStorage.setItem('tuudo.auth.v1', JSON.stringify({ access_token: 'test.test.test', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'test-refresh', user: { id, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, created_at: '2026-10-17T12:00:00.000Z' } })), userId);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: new Date('2026-10-18T12:00:00-03:00') });
  const snapshot = {
    imported: true, balanceDate: '2026-10-17',
    accounts: [{ id: 'checking', name: 'Conta principal', currency: 'BRL', balance: 100000 }],
    movements: [{ id: 'rent', accountId: 'checking', title: 'Aluguel', category: 'Moradia', date: '2026-10-17', cents: 120000, type: 'despesa', status: 'pendente' }],
    transfers: [],
    cards: [{ id: 'card', name: 'Cartão Azul', bank: 'Banco', limit: 500000, closingDay: 10, dueDay: 20, active: true, defaultAccountId: 'checking' }],
    charges: [{ id: 'charge', cardId: 'card', title: 'Compra', category: 'Casa', date: '2026-10-02', month: '2026-10', installment: 1, installments: 1, cents: 10000, status: 'aberta' }],
    invoiceLinks: [], investments: [], investmentOperations: [],
  };
  await page.route('**/rest/v1/finance_snapshots**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ state: snapshot, schema_version: 1, updated_at: '2026-10-17T12:00:00.000Z' }) }));
  await page.route('**/rest/v1/category_budgets**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto('/financas');
  const dueAlerts = page.getByRole('region', { name: 'Contas e faturas a vencer' });
  await expect(dueAlerts).toContainText('Aluguel');
  const summaryBottom = await page.locator('.finance-summary').evaluate(element => element.getBoundingClientRect().bottom + window.scrollY);
  const alertsTop = await dueAlerts.evaluate(element => element.getBoundingClientRect().top + window.scrollY);
  expect(alertsTop).toBeGreaterThanOrEqual(summaryBottom);
  await page.getByRole('button', { name: 'Abrir Fatura Cartão Azul' }).click();
  await expect(page.getByRole('heading', { name: 'Fatura · Cartão Azul' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Saldo em aberto/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('due alerts let the user confirm an account bill and pay a card invoice in place', async ({ page }) => {
  const userId = '550e8400-e29b-41d4-a716-446655440031';
  await page.addInitScript(id => localStorage.setItem('tuudo.auth.v1', JSON.stringify({ access_token: 'test.test.test', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'test-refresh', user: { id, aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, created_at: '2026-10-17T12:00:00.000Z' } })), userId);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: new Date('2026-10-18T12:00:00-03:00') });
  const snapshot = {
    imported: true, balanceDate: '2026-10-17',
    accounts: [{ id: 'checking', name: 'Conta principal', currency: 'BRL', balance: 100000 }],
    movements: [{ id: 'rent', accountId: 'checking', title: 'Aluguel', category: 'Moradia', date: '2026-10-17', cents: 12000, type: 'despesa', status: 'pendente' }],
    transfers: [],
    cards: [{ id: 'card', name: 'Cartão Azul', bank: 'Banco', limit: 500000, closingDay: 10, dueDay: 20, active: true, defaultAccountId: 'checking' }],
    charges: [{ id: 'charge', cardId: 'card', title: 'Compra', category: 'Casa', date: '2026-10-02', month: '2026-10', installment: 1, installments: 1, cents: 5000, status: 'aberta' }],
    invoiceLinks: [], investments: [], investmentOperations: [],
  };
  await page.route('**/rest/v1/finance_snapshots**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ state: snapshot, schema_version: 1, updated_at: '2026-10-17T12:00:00.000Z' }) }));
  await page.route('**/rest/v1/category_budgets**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto('/financas');
  const alerts = page.getByRole('region', { name: 'Contas e faturas a vencer' });
  await alerts.getByRole('button', { name: 'Pagar Aluguel' }).click();
  await expect(page.getByRole('heading', { name: 'Confirmar pagamento' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar como pago' }).click();
  await expect(alerts).not.toContainText('Aluguel');
  await alerts.getByRole('button', { name: 'Pagar Fatura Cartão Azul' }).click();
  await expect(page.getByRole('heading', { name: 'Pagar fatura' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar pagamento' }).click();
  await expect(alerts).toContainText('Tudo em dia');
  await expect(page.getByRole('region', { name: 'Saldos das contas' })).toContainText('R$ 830,00');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
