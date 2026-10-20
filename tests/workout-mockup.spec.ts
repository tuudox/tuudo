import { expect, test } from '@playwright/test';
import { createTrainingPlan } from '../src/features/workouts/workout-plan';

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

test('history reveals delete on swipe and removes the selected completed workout', async ({ page }) => {
  const plan = createTrainingPlan({ goal: 'hypertrophy', frequency: 3, weekdays: [1, 3, 5], setup: 'full_gym', focus: [], experience: 'beginner' });
  const startedAt = '2026-10-18T10:00:00.000Z';
  plan.sessions = [{ id: 'history-delete-test', weekday: 0, title: 'Treino de teste', exercises: plan.days[0].exercises, startedAt, finishedAt: '2026-10-18T11:00:00.000Z', sets: [] }];
  await page.addInitScript(value => {
    sessionStorage.setItem('tuudo.demo', 'true');
    localStorage.setItem('tuudo.demo.training-plan.v1', JSON.stringify(value));
  }, plan);
  await page.goto('/treinos?tab=progress');
  const row = page.locator('.wm-history-row');
  await expect(row).toContainText('Treino de teste');
  await row.evaluate(element => {
    const start = new Touch({ identifier: 1, target: element, clientX: 300, clientY: 100 });
    const end = new Touch({ identifier: 1, target: element, clientX: 220, clientY: 100 });
    element.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [start] }));
    element.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [end] }));
  });
  const deleteButton = page.getByRole('button', { name: 'Excluir treino Treino de teste' });
  await expect(deleteButton).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await deleteButton.click();
  await expect(row).toHaveCount(0);
  await expect(page.getByText('Seu histórico será formado pelos treinos concluídos.')).toBeVisible();
});
