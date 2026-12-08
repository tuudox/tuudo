import { test, expect } from '@playwright/test';

test('mobile primary navigation always opens the selected page at the top', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('tuudo.demo', 'true'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Seu dia, em equilíbrio.'})).toBeVisible();

  const navigation = page.getByRole('navigation', { name: 'Navegação principal' });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await navigation.getByRole('link', { name: 'Finanças' }).click();
  await expect(page.getByRole('heading',{name:'Saldo projetado no fim do mês'})).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await navigation.getByRole('link', { name: 'Hoje' }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('desktop sidebar exposes Mais and the Dados e backup page', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('tuudo.demo', 'true'));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');

  const navigation = page.getByRole('navigation', { name: 'Navegação principal' });
  await expect(navigation.getByRole('link', { name: 'Mais', exact: true })).toBeVisible();
  await expect(navigation.getByRole('link', { name: 'Metas', exact: true })).toHaveCount(0);
  await expect(navigation.getByRole('link', { name: 'Assistente', exact: true })).toBeVisible();
  await navigation.getByRole('link', { name: 'Mais', exact: true }).click();
  await expect(page.locator('.more-destinations a:visible')).toHaveCount(12);
  await expect(page.locator('.more-destinations').getByRole('link', { name: /Assistente/ })).toHaveCount(0);
  await expect(page.locator('.more-destinations').getByRole('link', { name: /Conciliação financeira/ })).toBeVisible();
  await page.getByRole('link', { name: /Cadastros financeiros/ }).click();
  await expect(page.getByRole('heading', { name: 'Cadastros', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Visões financeiras' }).getByRole('button', { name: 'Cadastros', exact: true })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Visões financeiras' }).getByRole('button', { name: 'Conciliação', exact: true })).toHaveCount(0);
  await navigation.getByRole('link', { name: 'Mais', exact: true }).click();
  await page.getByRole('link', { name: /Conciliação financeira/ }).click();
  await expect(page.getByRole('heading', { name: 'Conciliação de contas' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Visões financeiras' })).toHaveCount(0);
  await navigation.getByRole('link', { name: 'Mais', exact: true }).click();
  await page.getByRole('link', { name: /Dados e backup/ }).click();
  await expect(page.locator('.app-data-screen').getByRole('heading', { name: 'Dados e backup' })).toBeVisible();
});
