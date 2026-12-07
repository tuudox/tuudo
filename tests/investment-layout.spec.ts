import { expect, test } from '@playwright/test';
import { demoFinance, selectFinanceView } from './fixtures/finance';

test('investment values align across position cards when asset names wrap', async ({ page }) => {
  const userId = '550e8400-e29b-41d4-a716-446655440031';
  await page.addInitScript(id => localStorage.setItem('tuudo.auth.v1', JSON.stringify({
    access_token: 'test.fake.signature', refresh_token: 'test-refresh', token_type: 'bearer', expires_at: 4102444800,
    user: { id, aud: 'authenticated', role: 'authenticated', email: 'test@example.invalid', app_metadata: { provider: 'email' }, user_metadata: {} },
  })), userId);
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**', route =>
    new URL(route.request().url()).pathname.startsWith('/auth/v1/') ? route.fulfill({ json: [] }) : route.fallback());
  const state = structuredClone(demoFinance);
  state.imported = true;
  state.investments = [
    { id: 'long-name', ticker: 'AAAA3', name: 'Empresa de investimentos com um nome comprido', type: 'Ações', quantity: 10, currency: 'BRL', broker: 'Corretora principal', accountId: 'a', currentValueBrl: 125000, costValueBrl: 100000, active: true },
    { id: 'short-name', ticker: 'BBBB3', name: 'XYZ', type: 'Ações', quantity: 10, currency: 'BRL', broker: 'Rico', accountId: 'b', currentValueBrl: 98000, costValueBrl: 90000, active: true },
  ];
  await page.route('**/rest/v1/finance_snapshots*', route => route.fulfill({ json: { state, schema_version: 1, updated_at: '2026-12-06T12:00:00Z' } }));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/financas');
  await selectFinanceView(page, 'Patrimônio');
  const cards = page.locator('.investment-list article');
  await expect(cards).toHaveCount(2);
  const amountTops = await cards.locator('.investment-main > strong').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().top));
  expect(Math.abs(amountTops[0] - amountTops[1])).toBeLessThan(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.setViewportSize({ width: 360, height: 844 });
  const mobileAmountTops = await cards.locator('.investment-main > strong').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().top));
  expect(Math.abs(mobileAmountTops[0] - mobileAmountTops[1])).toBeLessThan(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
