import { test, expect } from '@playwright/test';
import { parseFinanceBackup, monthTotals, projectBalance } from '../src/features/finance/finance-data';

const fixture = { metadata: {gerado_em: "2026-10-17T12:00:00Z"}, dados: {
  accounts: [{ id: 'br', nome: 'Conta teste', currency: 'BRL', saldo_atual: 100 }, { id: 'extra', nome: 'Reserva teste', currency: 'BRL', saldo_atual: 50 }, { id: 'us', nome: 'Dólar teste', currency: 'USD', saldo_atual: 20 }],
  categories: [{ id: 'c', nome: 'Categoria teste' }],
  transactions: [
    { id: '1', account_id: 'br', category_id: 'c', amount: 100.10, type: 'receita', status: 'pago', date: '2026-10-01', description: 'Recebimento teste' },
    { id: '2', account_id: 'br', category_id: 'c', amount: 20.05, type: 'despesa', status: 'pago', date: '2026-10-02', description: 'Despesa teste' },
    { id: '3', account_id: 'br', category_id: 'c', amount: 30, type: 'despesa', status: 'pendente', date: '2026-10-03', description: 'Pendente teste' },
    { id: '4', account_id: 'us', category_id: 'c', amount: 5, type: 'receita', status: 'pago', date: '2026-10-04', description: 'Receita em dólar' },
    { id: '5', account_id: 'br', category_id: 'c', amount: 9, type: 'despesa', status: 'pago', date: '2026-11-02', description: 'Outro mês' },
  ],
} };
test('backup validation rejects broken references and separates realized from pending in cents', () => {
  const data = parseFinanceBackup(JSON.stringify(fixture));
  expect(monthTotals(data.movements.filter(m => m.accountId === 'br' && m.date.startsWith('2026-10')))).toEqual({income:10010, expense:2005, payable:3000, receivable:0});
  expect(projectBalance(data, '2026-10', new Set(['br']))?.projected).toBe(7000);
  expect(projectBalance(data, '2026-09', new Set(['br']))).toBeNull();
  expect(projectBalance(data, '2026-11', new Set(['br']))?.projected).toBe(7000);
  expect(projectBalance(data, '2026-10', new Set(['us']))?.projected).toBe(2000);
  const broken = structuredClone(fixture); broken.dados.transactions[0].account_id = 'missing';
  expect(() => parseFinanceBackup(JSON.stringify(broken))).toThrow('contas ausentes');
  const duplicated = structuredClone(fixture); duplicated.dados.transactions.push(duplicated.dados.transactions[0]);
  expect(() => parseFinanceBackup(JSON.stringify(duplicated))).toThrow('duplicados');
});
test('financial snapshot filters by month and currency without accidental writes', async ({page}) => {
  const userId='550e8400-e29b-41d4-a716-446655440024';
  const state=parseFinanceBackup(JSON.stringify(fixture));
  await page.addInitScript(id => localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.test.test',token_type:'bearer',expires_in:3600,expires_at:4102444800,refresh_token:'test-refresh',user:{id,aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:'2026-10-17T12:00:00.000Z'}})),userId);
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>route.fulfill({json:[]}));
  await page.route('**/rest/v1/finance_snapshots*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({state,schema_version:1,updated_at:'2026-10-17T12:00:00.000Z'})}));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/financas');
  const outgoing: string[] = [];
  page.on('request', r => { if (r.method() !== 'GET') outgoing.push(r.url()); });
  await page.getByRole('button',{name:'Mês anterior'}).click();
  await page.getByRole('button',{name:'Mês anterior'}).click();
  await expect(page.locator('.finance-result > strong')).toHaveText(/80,05/);
  await expect(page.getByRole('heading', { name: 'Saldo projetado no fim do mês' }).locator('..').locator('strong').first()).toHaveText(/120,00/);
  await expect(page.locator('.finance-global-filters').getByLabel('Conta', {exact:true})).toBeVisible();
  await page.getByLabel('Conta', {exact:true}).selectOption('br');
  await expect(page.getByRole('heading', { name: 'Saldo projetado no fim do mês' }).locator('..').locator('strong').first()).toHaveText(/70,00/);
  await page.getByLabel('Conta', {exact:true}).selectOption('todas');
  await expect(page.locator('.finance-movement')).toHaveCount(3);
  await page.getByLabel('Situação', {exact:true}).selectOption('pendente');
  await expect(page.locator('.finance-movement')).toHaveCount(1);
  await page.getByLabel('Situação', {exact:true}).selectOption('todos');
  await page.getByLabel('Moeda', {exact:true}).selectOption('USD');
  await expect(page.locator('.finance-movement')).toHaveCount(1);
  await expect(page.getByText('Receita em dólar', {exact:true})).toBeVisible();
  await page.getByLabel('Moeda', {exact:true}).selectOption('BRL');
  await page.getByRole('button',{name:'Próximo mês'}).click();
  await expect(page.getByText('Outro mês', {exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(outgoing.filter(url => /finance_snapshots|category_budgets/.test(url))).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify({...localStorage, ...sessionStorage}))).not.toContain('Recebimento teste');
  await page.reload();
  await page.getByRole('button',{name:'Mês anterior'}).click();
  await page.getByRole('button',{name:'Mês anterior'}).click();
  await expect(page.getByText('Recebimento teste', {exact:true})).toBeVisible();
});




