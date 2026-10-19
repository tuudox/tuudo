import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('tuudo.demo', 'true'));
});

test('theme choice and hidden financial values persist between visits', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/financas');
  await expect(page.getByText('R$ 0,00').first()).toBeVisible();
  await page.getByRole('button', { name: 'Ocultar valores' }).click();
  await expect(page.getByText('••••••').first()).toBeVisible();
  await page.goto('/mais');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Usar modo claro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Ativar modo escuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(13, 23, 31)');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Usar modo claro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Mostrar valores', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Ocultar valores', exact: true })).toBeVisible();
});

test('mobile quick shortcut saves a paid expense after choosing an account', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/financas?view=manage');
  await page.getByRole('button', { name: 'Nova conta' }).click();
  await page.getByLabel('Nome', { exact: true }).fill('Conta do dia a dia');
  await page.getByLabel('Saldo inicial').fill('10000');
  await page.getByRole('button', { name: 'Salvar cadastro' }).click();
  await page.getByRole('button', { name: 'Fazer lançamento rápido' }).click();
  const dialog = page.getByRole('dialog', { name: 'Lançamento rápido' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Descrição do lançamento')).toHaveCSS('font-size', '16px');
  await dialog.getByLabel('Valor do lançamento').pressSequentially('2549');
  await expect(dialog.getByLabel('Valor do lançamento')).toHaveValue('25,49');
  await dialog.getByLabel('Descrição do lançamento').fill('Café na rua');
  await dialog.getByRole('button', { name: 'Salvar lançamento' }).click();
  const confirmation = page.getByRole('dialog', { name: 'Lançamento salvo' });
  await expect(confirmation.getByRole('heading', { name: 'Lançamento salvo' })).toBeVisible();
  await confirmation.getByRole('button', { name: 'Concluir' }).click();
  await expect(page.locator('.entry-row').filter({ hasText: 'Café na rua' })).toContainText('Pago');
  await expect(page.locator('.entry-row').filter({ hasText: 'Café na rua' })).toContainText('25,49');
  await page.getByRole('button', { name: 'Ocultar valores', exact: true }).click();
  await page.getByRole('button', { name: 'Fazer lançamento rápido' }).click();
  const repeat = page.getByRole('dialog', { name: 'Lançamento rápido' });
  await repeat.getByLabel('Descrição do lançamento').fill('Café');
  const previous = repeat.getByRole('button', { name: /Café na rua/ });
  await expect(previous).toContainText('••••••');
  await previous.click();
  await expect(repeat.getByRole('textbox', { name: 'Valor do lançamento' })).toHaveValue('25,49');
  await expect(repeat.getByRole('textbox', { name: 'Valor do lançamento' })).toHaveAttribute('type', 'password');
  await repeat.getByRole('button', { name: 'Mostrar valor do lançamento' }).click();
  await expect(repeat.getByRole('textbox', { name: 'Valor do lançamento' })).toHaveAttribute('type', 'text');
  await expect(repeat.getByLabel('Conta do lançamento')).toHaveValue(/.+/);
  await repeat.getByRole('button', { name: 'Cancelar' }).click();
});
