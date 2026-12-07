import { test, expect, type Page } from '@playwright/test';
import { demoFinance } from './fixtures/finance';

const userId='88888888-8888-4888-8888-888888888888';

async function mockFinance(page:Page){
  await page.addInitScript(id=>{
    const user={id,aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{}};
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.fake.signature',refresh_token:'test-refresh',token_type:'bearer',expires_at:4102444800,user}));
  },userId);
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**',route=>new URL(route.request().url()).pathname.startsWith('/auth/v1/')?route.fulfill({json:[]}):route.fallback());
  await page.route('**/rest/v1/finance_snapshots*',route=>route.request().method()==='GET'?route.fulfill({json:{state:demoFinance,updated_at:'2026-12-06T10:00:00.000Z'}}):route.fulfill({json:[{updated_at:'2026-12-06T10:00:00.000Z'}]}));
}

test('masked financial amounts have an accessible name',async({page})=>{
  await mockFinance(page);
  await page.goto('/financas?view=reports');
  await expect(page.getByRole('heading',{name:'Entenda seus movimentos'})).toBeVisible();
  await page.getByRole('button',{name:'Ocultar valores'}).click();
  const spokenLabel=page.locator('.money-value-sr-only').first();
  await expect(spokenLabel).toHaveText('Valor oculto');
  await expect(spokenLabel).toBeAttached();
  await expect(page.getByText('••••••').first()).toBeVisible();
  await expect(page.locator('.expense-heatmap-day').first()).toHaveAttribute('aria-label', /Valor oculto/);
  await expect(page.locator('.report-trend-month').first()).toHaveAttribute('aria-label', /Valor oculto/);
});
