import { expect, test, type Page } from '@playwright/test';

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

async function seedFinance(page: Page) {
  await page.addInitScript(() => {
    const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',email:'test@example.invalid',app_metadata:{provider:'email'},user_metadata:{}};
    localStorage.setItem('tuudo.auth.v1',JSON.stringify({access_token:'test.test.test',refresh_token:'test-refresh',token_type:'bearer',expires_at:4102444800,user}));
  });
  await page.route('https://iqsuankjqwpklwvlnfgy.supabase.co/**', route => route.fulfill({ json: [] }));
  let state = {
    imported: true, balanceDate: null, movements: [], transfers: [], charges: [],
    accounts: [{ id: 'bank', name: 'Conta do dia a dia', currency: 'BRL', balance: 10000 }],
    cards: [{ id: 'visa', name: 'Cartão teste', bank: 'Banco', limit: 200000, closingDay: 10, dueDay: 17, active: true }],
  };
  await page.route('**/rest/v1/finance_snapshots*', route => {
    if (route.request().method() === 'POST') {
      state = route.request().postDataJSON().state;
      return route.fulfill({ status: 201 });
    }
    return route.fulfill({ json: { state } });
  });
}

test('mobile quick shortcut saves a paid expense after choosing an account', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedFinance(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Fazer lançamento rápido' }).click();
  const dialog = page.getByRole('dialog', { name: 'Novo lançamento' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Descrição')).toHaveCSS('font-size', '16px');
  await dialog.getByLabel('Valor').pressSequentially('2549');
  await expect(dialog.getByLabel('Valor')).toHaveValue('25,49');
  await dialog.getByLabel('Descrição').fill('Café na rua');
  await dialog.getByLabel('Situação').selectOption('pago');
  const saved = page.waitForResponse(response => response.url().includes('/finance_snapshots?') && response.request().method() === 'POST');
  await dialog.getByRole('button', { name: 'Salvar lançamento' }).click();
  expect((await saved).ok()).toBe(true);
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.entry-row').filter({ hasText: 'Café na rua' })).toContainText('Pago');
  await expect(page.locator('.entry-row').filter({ hasText: 'Café na rua' })).toContainText('25,49');
  await page.getByRole('button', { name: 'Ocultar valores', exact: true }).click();
  await page.goto('/');
  await page.getByRole('button', { name: 'Fazer lançamento rápido' }).click();
  const repeat = page.getByRole('dialog', { name: 'Novo lançamento' });
  await repeat.getByLabel('Descrição').fill('Café');
  const previous = repeat.getByRole('button', { name: /Café na rua/ });
  await expect(previous).toContainText('••••••');
  await previous.click();
  await expect(repeat.getByLabel('Valor', { exact: true })).toHaveValue('25,49');
  await expect(repeat.getByLabel('Valor', { exact: true })).toHaveAttribute('type', 'password');
  await repeat.getByRole('button', { name: 'Mostrar valor do lançamento' }).click();
  await expect(repeat.getByLabel('Valor', { exact: true })).toHaveAttribute('type', 'text');
  await expect(repeat.getByLabel('Conta', { exact: true })).toHaveValue(/.+/);
  await repeat.getByRole('button', { name: 'Cancelar' }).click();
});

test('unified entry saves a backdated monthly card charge to the selected invoice', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 844 });
  await page.clock.setFixedTime(new Date('2026-11-24T12:00:00Z'));
  await seedFinance(page);

  await page.goto('/financas?view=entries');
  const create = page.getByRole('button', { name: 'Novo lançamento', exact: true });
  await expect(create).toHaveCount(1);
  await create.click();
  const dialog = page.getByRole('dialog', { name: 'Novo lançamento' });
  await dialog.getByLabel('Tipo', { exact: true }).selectOption('cartao');
  await dialog.getByLabel('Cartão da compra').selectOption({ label: 'Cartão teste' });
  await dialog.getByLabel('Data da compra').fill('2026-10-21');
  await expect(dialog.getByLabel('Fatura', { exact: true })).toHaveValue('2026-11');
  await dialog.getByLabel('Forma de cobrança').selectOption('installments');
  await expect(dialog.getByLabel('Parcelas', { exact: true })).toBeVisible();
  await dialog.getByLabel('Forma de cobrança').selectOption('recurring');
  await expect(dialog.getByLabel('Parcelas', { exact: true })).toHaveCount(0);
  await dialog.getByLabel('Primeira fatura').fill('2026-10');
  await dialog.getByLabel('Descrição', { exact: true }).fill('Academia teste');
  await dialog.getByLabel('Valor mensal').fill('9900');

  for (const width of [320, 390, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    const amount = (await dialog.getByLabel('Valor mensal').boundingBox())!;
    const date = (await dialog.getByLabel('Data da compra').boundingBox())!;
    expect(Math.abs(amount.width-date.width)).toBeLessThan(1);
    if (width === 1024) expect(Math.abs(amount.y-date.y)).toBeLessThan(1);
  }

  await dialog.getByRole('button', { name: 'Salvar lançamento' }).click();
  await expect(page.getByRole('heading', { name: 'Faturas de outubro de 2026' })).toBeVisible();
  const charge = page.locator('.finance-movement').filter({ hasText: 'Academia teste' });
  await expect(charge).toContainText('21/10/2026');
  await expect(charge).toContainText('Recorrente mensal');
});
