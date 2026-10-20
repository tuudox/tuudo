import { expect, test } from '@playwright/test';

test('workout overview uses Tuudo navigation and avoids sample-only metrics', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('tuudo.demo', 'true'));
  await page.goto('/treinos');
  await expect(page.getByRole('heading', { name: 'Treinos', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Navegação interna de treinos' })).toBeVisible();
  await expect(page.locator('.sidebar')).toBeVisible();
  await expect(page.getByText('Rodrigo Nunes')).toHaveCount(0);
  await expect(page.getByText('480 kcal')).toHaveCount(0);
  await expect(page.getByText('Sem registros', { exact: true }).first()).toBeVisible();

  const nav = page.getByRole('navigation', { name: 'Navegação interna de treinos' });
  await nav.getByRole('button', { name: 'Evolução' }).click();
  await expect(page).toHaveURL(/tab=progress/);
  await expect(page.getByRole('heading', { name: 'Evolução', exact: true })).toBeVisible();
  await expect(page.getByText('Seu histórico será formado pelos treinos concluídos.')).toBeVisible();

  await nav.getByRole('button', { name: 'Perfil' }).click();
  await expect(page).toHaveURL(/tab=profile/);
  await expect(page.getByRole('button', { name: 'Gerenciar meus treinos' })).toBeVisible();

  await nav.getByRole('button', { name: 'Fichas' }).click();
  await expect(page).toHaveURL(/tab=plan/);
  await expect(page.getByRole('heading', { name: 'Nenhuma ficha criada' })).toBeVisible();
  await page.getByRole('button', { name: 'Criar planejamento' }).click();
  await expect(page.getByRole('heading', { name: 'Encontre seu ritmo.' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
