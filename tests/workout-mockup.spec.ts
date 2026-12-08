import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { createTrainingPlan } from '../src/features/workouts/workout-plan';
import { exerciseLibrary } from '../src/features/workouts/exercise-library';
import { workoutGamification } from '../src/features/workouts/workout-gamification';
import { nextRecoveryReadyWorkout, workoutPlanReview } from '../src/features/workouts/workout-recovery';

test('workout overview uses Tuudo navigation and avoids sample-only metrics', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('tuudo.demo', 'true'));
  await page.goto('/treinos');
  await expect(page.getByRole('heading', { name: 'Treinos', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Navegação interna de treinos' })).toBeVisible();
  await expect(page.locator('.sidebar')).toBeVisible();
  await expect(page.getByText('Rodrigo Nunes')).toHaveCount(0);
  await expect(page.getByText('480 kcal')).toHaveCount(0);
  await expect(page.getByText('Seu próximo treino começa com uma ficha.')).toBeVisible();

  const nav = page.getByRole('navigation', { name: 'Navegação interna de treinos' });
  await expect(nav.getByRole('button')).toHaveCount(5);
  expect(await nav.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  expect(await nav.locator('button').evaluateAll(elements => elements.every(element => Number.parseFloat(getComputedStyle(element).fontSize) >= 12))).toBe(true);
  await nav.getByRole('button', { name: 'Evolução' }).click();
  await expect(page).toHaveURL(/tab=progress/);
  await expect(page.getByRole('heading', { name: 'Evolução', exact: true })).toBeVisible();
  await page.locator('details.wm-evolution-history > summary').click();
  await expect(page.getByText('Seu histórico será formado pelos treinos concluídos.')).toBeVisible();

  await nav.getByRole('button', { name: 'Perfil' }).click();
  await expect(page).toHaveURL(/tab=profile/);
  await expect(page.getByRole('button', { name: 'Gerenciar meus treinos' })).toBeVisible();
  const reminders = page.getByRole('switch', { name: 'Lembretes e notificações de treino' });
  await expect(reminders).toBeVisible();
  await expect(reminders).toBeDisabled();
  await expect(page).toHaveURL(/tab=profile/);
  await expect(page.getByRole('region', { name: 'Avisos de descanso' })).toHaveCount(0);

  await page.goto('/treinos?tab=plan');
  await nav.getByRole('button', { name: 'Fichas' }).click();
  await expect(page).toHaveURL(/tab=plan/);
  await expect(page.getByRole('heading', { name: 'Nenhuma ficha criada' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Começar do zero' }).click();
  await expect(page.getByRole('heading', { name: 'Defina sua ficha' })).toBeVisible();
  expect(await page.getByLabel('Nome da ficha').evaluate(element => getComputedStyle(element).fontSize)).toBe('16px');
  await page.getByLabel('Treinos na divisão por semana').selectOption('2');
  await page.getByRole('button', { name: 'Escolher exercícios' }).click();
  await expect(page.getByRole('heading', { name: 'Monte o Treino A' })).toBeVisible();
  const exerciseSearch=page.getByRole('searchbox',{name:'Buscar exercício'});
  await expect(exerciseSearch).toBeVisible();
  await expect(exerciseSearch).toBeFocused();
  expect(await exerciseSearch.evaluate(element => getComputedStyle(element).fontSize)).toBe('16px');
  await exerciseSearch.fill('Leg Press com Postura Fechada');
  const exerciseCard=page.locator('.exercise-picker-card').filter({has:page.locator('h4',{hasText:/^Leg Press com Postura Fechada$/i})}).first();
  await expect(exerciseCard).toContainText('Quadríceps');
  await exerciseCard.getByRole('button',{name:'Adicionar à ficha'}).click();
  await page.getByRole('button',{name:'Buscar na biblioteca'}).click();
  await expect(exerciseSearch).toBeFocused();
  await exerciseSearch.fill('ELEVACAO LATERAL NA MAQUINA');
  await expect(page.locator('.exercise-picker-card h4',{hasText:'Elevação lateral na máquina'})).toBeVisible();
  await page.getByRole('button',{name:'Fechar busca'}).click();
  await page.getByRole('button', { name: 'Exercício personalizado' }).click();
  const exerciseEditor = page.getByRole('region', { name: 'Exercício 2' });
  await exerciseEditor.getByRole('textbox', { name: 'Nome do exercício' }).fill('Agachamento livre');
  const reps = exerciseEditor.getByRole('textbox', { name: 'Repetições ou tempo' });
  expect(await reps.evaluate(element => getComputedStyle(element).fontSize)).toBe('16px');
  await reps.fill('8–12');
  await page.getByRole('button', { name: 'Salvar e continuar para Treino 2' }).click();
  await expect(page.getByRole('heading', { name: 'Monte o Treino B' })).toBeVisible();
  await page.getByRole('button', { name: 'Exercício personalizado' }).click();
  const secondExercise = page.getByRole('region', { name: 'Exercício 1' });
  await secondExercise.getByRole('textbox', { name: 'Nome do exercício' }).fill('Levantamento terra');
  await secondExercise.getByRole('textbox', { name: 'Repetições ou tempo' }).fill('6–8');
  await page.getByRole('button', { name: 'Salvar ficha' }).click();
  await expect(page.getByRole('heading', { name: 'Minha ficha' })).toBeVisible();
  await page.goto('/treinos?tab=profile');
  await page.getByRole('button', { name: 'Dados e medidas' }).click();
  await expect(page).toHaveURL(/tab=body/);
  await expect(page.getByRole('heading', { name: 'Acompanhamento', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Navegação interna de treinos' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Medidas corporais/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Fotos de evolução/ })).toBeVisible();
  await page.getByRole('button', { name: /Medidas corporais/ }).click();
  await expect(page).toHaveURL(/tab=measurements/);
  await expect(page.getByRole('heading', { name: 'Dados e medidas', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Histórico de medidas' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fotos de evolução' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Voltar ao perfil' })).toBeVisible();
  await page.getByRole('button', { name: 'Adicionar registro' }).click();
  await expect(page.locator('.body-measurement-form')).toBeInViewport({ ratio: 0.1 });
  await expect(page.getByLabel('Data da medição')).toBeInViewport({ ratio: 1 });
  expect(await page.getByLabel('Peso (kg)', { exact: true }).evaluate(element => getComputedStyle(element).fontSize)).toBe('16px');
  await page.getByLabel('Data da medição').fill('2026-10-19');
  await page.getByLabel('Peso (kg)', { exact: true }).fill('81.2');
  await page.getByRole('button', { name: 'Salvar registro' }).click();
  await expect(page.locator('.body-measurement-cards')).toContainText('81,2');
  await expect(page.locator('.body-measurement-table-wrap')).toContainText('81.2 kg');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await page.locator('.body-measurement-table-wrap').evaluate(element => element.clientWidth <= window.innerWidth)).toBe(true);
  page.once('dialog', dialog => dialog.accept());
  const mobileRecord=page.locator('.body-measure-swipe-row');
  expect(await mobileRecord.evaluate(element => element.getBoundingClientRect().height)).toBeLessThan(100);
  await mobileRecord.locator('article').focus();
  await expect(mobileRecord.getByRole('button',{name:/Editar medidas/})).toBeVisible();
  await expect(mobileRecord.getByRole('button',{name:/Excluir registro/})).toBeVisible();
  await mobileRecord.getByRole('button', { name: /Excluir registro/ }).click();
  await expect(page.locator('.body-measurement-history')).toContainText('Os registros salvos aparecerão aqui.');
  await page.goto('/treinos?view=legacy');
  await expect(page.getByRole('heading', { name: 'Medidas e fotos' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Medidas' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('AI workout setup separates preferences into five clear mobile steps', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('tuudo.demo', 'true'));
  await page.goto('/treinos?view=legacy');
  await expect(page.getByRole('heading', { name: 'Como quer montar sua ficha?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gerar sugestão com IA' })).toBeVisible();
  await page.getByRole('button', { name: 'Gerar sugestão com IA' }).click();

  const steps = page.getByRole('navigation', { name: 'Etapas da sugestão' });
  await expect(steps).toContainText('Objetivo');
  await expect(steps).toContainText('Frequência');
  await expect(steps).toContainText('Regiões');
  await expect(steps).toContainText('Equipamentos');
  await expect(steps).toContainText('Revisão');
  for (const heading of ['Seu objetivo', 'Sua rotina semanal', 'Regiões do corpo', 'Equipamentos e tempo', 'Revisão e privacidade']) {
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    if (heading !== 'Revisão e privacidade') await page.getByRole('button', { name: 'Continuar' }).click();
  }
  await expect(page.getByRole('button', { name: 'Gerar ficha com IA' })).toBeDisabled();
});

test('history reveals delete on swipe and removes the selected completed workout', async ({ page }) => {
  const plan = createTrainingPlan({ goal: 'hypertrophy', frequency: 3, weekdays: [1, 3, 5], setup: 'full_gym', focus: [], experience: 'beginner' });
  const startedAt = '2026-10-18T10:00:00.000Z';
  plan.sessions = [{ id: 'history-delete-test', weekday: 0, title: 'Treino de teste', exercises: plan.days[0].exercises, startedAt, finishedAt: '2026-10-18T11:00:00.000Z', sets: [{ exerciseIndex: 0, setIndex: 0, value: 10, unit: 'reps', loadKg: 20, completedAt: '2026-10-18T10:30:00.000Z' }] }];
  await page.addInitScript(value => {
    sessionStorage.setItem('tuudo.demo', 'true');
    localStorage.setItem('tuudo.demo.training-plan.v1', JSON.stringify(value));
  }, plan);
  await page.goto('/treinos?tab=progress');
  await page.locator('details.wm-evolution-history > summary').click();
  const row = page.locator('.wm-history-row');
  await expect(row).toContainText('Treino de teste');
  await row.getByRole('article').focus();
  const editButton = page.getByRole('button', { name: 'Editar treino Treino de teste' });
  const deleteButton = page.getByRole('button', { name: 'Excluir treino Treino de teste' });
  await expect(editButton).toBeVisible();
  await expect(deleteButton).toBeVisible();
  await expect(editButton.locator('svg')).toBeVisible();
  await expect(deleteButton.locator('svg')).toBeVisible();
  await editButton.click();
  await expect(page.getByRole('group', { name: 'Corrigir séries registradas' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar correções' }).click();
  page.once('dialog', dialog => dialog.accept());
  await deleteButton.click();
  await expect(row).toHaveCount(0);
  await expect(page.getByText('Seu histórico será formado pelos treinos concluídos.')).toBeVisible();
});

test('gamification totals XP, weekly workouts and cardio from recorded activity', () => {
  const now = new Date('2026-10-19T12:00:00');
  const plan = createTrainingPlan({ goal: 'hypertrophy', frequency: 3, weekdays: [1, 3, 5], setup: 'full_gym', focus: [], experience: 'beginner' });
  const sessions = [0, 1].map(index => ({
    id: `gamification-${index}`, weekday: 1, title: 'Treino de teste', exercises: plan.days[0].exercises,
    startedAt: new Date(now.getTime() - index * 60_000).toISOString(), finishedAt: now.toISOString(),
    sets: [{ exerciseIndex: 0, setIndex: 0, value: 10, unit: 'reps' as const, loadKg: 20, completedAt: now.toISOString() }],
  }));
  const stats = workoutGamification(sessions, [{ id: 'cardio-1', date: '2026-10-19', mode: 'Caminhada', minutes: 20, intensity: 'Moderada' }], 3, now);
  expect(stats.xp).toBe(150);
  expect(stats.level).toBe(1);
  expect(stats.weeklyWorkouts).toBe(2);
  expect(stats.weeklyCardioMinutes).toBe(20);
  expect(stats.badges.find(badge => badge.id === 'first-workout')?.unlocked).toBe(true);
  expect(stats.badges.find(badge => badge.id === 'cardio-hour')?.progress).toBe(20);
  expect(stats.badges.find(badge => badge.id === 'seventy-five-workouts')).toMatchObject({ progress: 2, target: 75, unlocked: false });
  expect(stats.badges.find(badge => badge.id === 'twenty-cardio-hours')).toMatchObject({ progress: 20, target: 1200, unlocked: false });
  expect(stats.badges.find(badge => badge.id === 'thousand-sets')).toMatchObject({ progress: 2, target: 1000, unlocked: false });
});

test('gamification counts a partial workout with work sets but excludes empty or warm-up-only sessions', () => {
  const now = new Date('2026-10-19T12:00:00');
  const plan = createTrainingPlan({ goal: 'hypertrophy', frequency: 3, weekdays: [1, 3, 5], setup: 'full_gym', focus: [], experience: 'beginner' });
  const startedAt = new Date(now.getTime() - 60_000).toISOString();
  const partial = { id: 'partial', weekday: 1, title: 'Treino parcial', exercises: plan.days[0].exercises, startedAt, finishedAt: now.toISOString(), sets: [0, 1, 2].map(exerciseIndex => ({ exerciseIndex, setIndex: 0, value: 10, unit: 'reps' as const, loadKg: 20, completedAt: now.toISOString() })) };
  const sessions = [
    partial,
    { id: 'empty', weekday: 1, title: 'Sessão vazia', exercises: plan.days[0].exercises, startedAt, finishedAt: now.toISOString(), sets: [] },
    { id: 'warmup-only', weekday: 1, title: 'Apenas aquecimento', exercises: plan.days[0].exercises, startedAt, finishedAt: now.toISOString(), sets: [{ exerciseIndex: 0, setIndex: 0, value: 10, unit: 'reps' as const, loadKg: 10, completedAt: now.toISOString(), kind: 'warmup' as const }] },
    { id: 'still-active', weekday: 1, title: 'Em andamento', exercises: plan.days[0].exercises, startedAt: now.toISOString(), sets: [] },
  ];
  const stats = workoutGamification(sessions, [], 3, now);
  expect(stats.completedCount).toBe(1);
  expect(stats.weeklyWorkouts).toBe(1);
  expect(stats.xp).toBe(65);
  expect(stats.badges.find(badge => badge.id === 'first-workout')?.unlocked).toBe(true);
});

test('overview and gamification both count partial workouts with logged work sets', async ({ page }) => {
  const plan = createTrainingPlan({ goal: 'hypertrophy', frequency: 3, weekdays: [1, 3, 5], setup: 'full_gym', focus: [], experience: 'beginner' });
  const now = Date.now();
  const startedAt = new Date(now - 60_000).toISOString();
  const finishedAt = new Date(now).toISOString();
  plan.sessions = [
    { id: 'partial-home', weekday: 1, title: 'Treino parcial', exercises: plan.days[0].exercises, startedAt, finishedAt, sets: [0, 1, 2].map(exerciseIndex => ({ exerciseIndex, setIndex: 0, value: 10, unit: 'reps', loadKg: 20, completedAt: finishedAt })) },
    { id: 'empty-home', weekday: 1, title: 'Sessão vazia', exercises: plan.days[0].exercises, startedAt, finishedAt, sets: [] },
    { id: 'warmup-home', weekday: 1, title: 'Apenas aquecimento', exercises: plan.days[0].exercises, startedAt, finishedAt, sets: [{ exerciseIndex: 0, setIndex: 0, value: 10, unit: 'reps', loadKg: 10, completedAt: finishedAt, kind: 'warmup' }] },
  ];
  await page.addInitScript(value => {
    sessionStorage.setItem('tuudo.demo', 'true');
    localStorage.setItem('tuudo.demo.training-plan.v1', JSON.stringify(value));
  }, plan);
  await page.goto('/treinos');
  await expect(page.locator('.wm-home-overview .wm-evolution-stats article').filter({ hasText: 'Treinos de força' })).toContainText('1');
  const gamification = page.getByRole('region', { name: 'Incentivos de treino' });
  await expect(gamification).toContainText('65 XP');
  await expect(gamification.getByRole('progressbar', { name: '1 de 3 treinos nesta semana' })).toBeVisible();
  await expect(gamification.locator('.wm-badge-list article')).toHaveCount(4);
  const completed = gamification.locator('.wm-completed-badges');
  await expect(completed.getByText('Primeiro treino', { exact: true })).toBeHidden();
  await completed.locator('summary').click();
  await expect(completed.getByText('Primeiro treino', { exact: true })).toBeVisible();
});

test('overview suggests the next scheduled workout after a workout was completed today', async ({ page }) => {
  const plan = createTrainingPlan({ goal: 'hypertrophy', frequency: 3, weekdays: [1, 3, 5], setup: 'full_gym', focus: [], experience: 'beginner' });
  const today = new Date().getDay();
  const nextDay = (today + 1) % 7;
  const todayWorkout = { ...plan.days[0], weekday: today, title: 'Treino concluído hoje', focus: ['chest' as const], exercises: [{ ...plan.days[0].exercises[0], focus: 'chest' as const }] };
  const nextWorkout = { ...plan.days[0], weekday: nextDay, title: 'Próxima ficha', focus: ['legs' as const], exercises: [{ ...plan.days[0].exercises[0], focus: 'legs' as const }] };
  const finishedAt = new Date().toISOString();
  plan.profile = { ...plan.profile, frequency: 2, weekdays: [today, nextDay] };
  plan.days = [todayWorkout, nextWorkout];
  plan.sessions = [{ id: 'completed-today', weekday: today, title: todayWorkout.title, exercises: todayWorkout.exercises, startedAt: finishedAt, finishedAt, sets: [{ exerciseIndex: 0, setIndex: 0, value: 10, unit: 'reps', loadKg: 20, completedAt: finishedAt }] }];
  await page.addInitScript(value => {
    sessionStorage.setItem('tuudo.demo', 'true');
    if (!localStorage.getItem('tuudo.demo.training-plan.v1')) localStorage.setItem('tuudo.demo.training-plan.v1', JSON.stringify(value));
  }, plan);
  await page.goto('/treinos');
  const suggestion = page.locator('.wm-today');
  await expect(suggestion).toContainText('Próximo treino');
  await expect(suggestion).toContainText('Próxima ficha');
  await expect(suggestion).toContainText('Treino B');
  await expect(suggestion).not.toContainText('Treino concluído hoje');
  await page.setViewportSize({ width: 390, height: 844 });
  await suggestion.click();
  await expect(page).toHaveURL(/view=legacy/);
  await expect(page.getByRole('heading', { name: 'Próxima ficha', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Leg press', exact: true })).toBeVisible();
  await page.getByRole('spinbutton', { name: /Quantidade.*série 1/ }).fill('10');
  await page.getByRole('button', { name: /Concluir série 1/ }).click();
  await expect(page.getByText('Série 2 de 2', { exact: true })).toBeVisible();
  await page.goto('/treinos');
  await page.getByRole('button', { name: /Retomar treino/ }).click();
  await expect(page.getByRole('heading', { name: 'Próxima ficha', exact: true })).toBeVisible();
  await expect(page.getByText('Série 2 de 2', { exact: true })).toBeVisible();
});

test('Today and the workout overview recommend the same recovery-based split', async ({ page }) => {
  const now = new Date();
  now.setHours(12, 0, 0, 0);
  await page.clock.setFixedTime(now);
  const today = now.getDay();
  const nextDay = (today + 1) % 7;
  const plan = createTrainingPlan({ goal: 'hypertrophy', frequency: 2, weekdays: [today, nextDay], setup: 'full_gym', focus: [], experience: 'beginner' }, now.toISOString());
  plan.profile = { ...plan.profile, frequency: 2, weekdays: [today, nextDay] };
  const chestExercise = { ...plan.days[0].exercises[0], name: 'Supino reto', focus: 'chest' as const };
  const legExercise = { ...plan.days[1].exercises[0], name: 'Leg press', focus: 'legs' as const };
  plan.days = [
    { ...plan.days[0], weekday: today, title: 'Treino A · Peito', focus: ['chest'], exercises: [chestExercise] },
    { ...plan.days[1], weekday: nextDay, title: 'Treino B · Pernas', focus: ['legs'], exercises: [legExercise] },
  ];
  const completedAt = new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString();
  plan.sessions = [{
    id: 'today-chest-session', weekday: today, title: plan.days[0].title, exercises: [chestExercise],
    startedAt: new Date(now.getTime() - 4 * 60 * 60 * 1000).toISOString(), finishedAt: completedAt,
    sets: [{ exerciseIndex: 0, setIndex: 0, value: 10, unit: 'reps', loadKg: 20, completedAt }],
  }];
  await page.addInitScript(value => {
    sessionStorage.setItem('tuudo.demo', 'true');
    localStorage.setItem('tuudo.demo.training-plan.v1', JSON.stringify(value));
  }, plan);
  await page.goto('/');
  const todayMovement = page.locator('.today-movement');
  await expect(todayMovement).toContainText('Próximo treino recomendado');
  await expect(todayMovement.locator('h3')).toHaveText('Treino B · Pernas');
  await expect(todayMovement).toContainText('Você já concluiu um treino hoje; esta é a próxima recomendação.');
  await todayMovement.getByRole('link', { name: 'Ver próximo treino' }).click();
  const workoutSuggestion = page.locator('.wm-today');
  await expect(workoutSuggestion).toContainText('Próximo treino');
  await expect(workoutSuggestion).toContainText('Treino B · Pernas');
});

test('recovery logic surfaces the most rested split when every trained focus is still within 48 hours', () => {
  const now = new Date(2026, 9, 22, 18);
  const chestDay = now.getDay();
  const legsDay = (chestDay + 1) % 7;
  const chestExercise = { name: 'Supino', focus: 'chest' as const, sets: 3, reps: '8–12', restSeconds: 90 };
  const legsExercise = { name: 'Leg press', focus: 'legs' as const, sets: 3, reps: '8–12', restSeconds: 90 };
  const days = [
    { weekday: chestDay, title: 'Peito', focus: ['chest' as const], exercises: [chestExercise] },
    { weekday: legsDay, title: 'Pernas', focus: ['legs' as const], exercises: [legsExercise] },
  ];
  const startedAt = new Date(now.getTime() - 26 * 60 * 60 * 1000).toISOString();
  const session = {
    id: 'recovery-priority', weekday: chestDay, title: 'Treino misto', exercises: [chestExercise, legsExercise],
    startedAt, finishedAt: new Date(now.getTime() - 4 * 60 * 60 * 1000).toISOString(),
    sets: [
      { exerciseIndex: 0, setIndex: 0, value: 10, unit: 'reps' as const, loadKg: 20, completedAt: new Date(now.getTime() - 4 * 60 * 60 * 1000).toISOString() },
      { exerciseIndex: 1, setIndex: 0, value: 10, unit: 'reps' as const, loadKg: 20, completedAt: new Date(now.getTime() - 20 * 60 * 60 * 1000).toISOString() },
    ],
  };
  const recommendation = nextRecoveryReadyWorkout(days, [session], now);
  expect(recommendation?.mostRecoveredNow?.day.title).toBe('Pernas');
  expect(recommendation?.mostRecoveredNow?.focus).toBe('legs');
  expect(recommendation?.mostRecoveredNow?.ready).toBe(false);
  expect(recommendation?.mostRecoveredNow?.remainingHours).toBe(28);
});

test('recovery recommendation follows the most recovered split regardless of calendar weekday', () => {
  const now = new Date('2026-10-22T18:00:00Z');
  const chest = { name: 'Supino', focus: 'chest' as const, sets: 3, reps: '8–12', restSeconds: 90 };
  const legs = { name: 'Leg press', focus: 'legs' as const, sets: 3, reps: '8–12', restSeconds: 90 };
  const recommendation = nextRecoveryReadyWorkout([
    { weekday: 0, title: 'Peito', focus: ['chest'], exercises: [chest] },
    { weekday: 1, title: 'Pernas', focus: ['legs'], exercises: [legs] },
  ], [{ id: 'prior-session', weekday: 3, title: 'Peito', exercises: [chest], startedAt: '2026-10-22T10:00:00Z', finishedAt: '2026-10-22T11:00:00Z', sets: [{ exerciseIndex: 0, setIndex: 0, value: 10, unit: 'reps', loadKg: 20, completedAt: '2026-10-22T11:00:00Z' }] }], now);
  expect(recommendation?.day.title).toBe('Pernas');
  expect(recommendation?.date).toEqual(now);
});

test('when multiple splits have rested, recommend the split performed longest ago', () => {
  const now = new Date('2026-10-22T18:00:00Z');
  const chest = { name: 'Supino', focus: 'chest' as const, sets: 3, reps: '8–12', restSeconds: 90 };
  const legs = { name: 'Leg press', focus: 'legs' as const, sets: 3, reps: '8–12', restSeconds: 90 };
  const days = [
    { weekday: 1, title: 'Treino A · Peito', focus: ['chest' as const], exercises: [chest] },
    { weekday: 2, title: 'Treino B · Pernas', focus: ['legs' as const], exercises: [legs] },
  ];
  const makeSession = (id: string, weekday: number, title: string, exercise: typeof chest | typeof legs, daysAgo: number) => {
    const completedAt = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
    return { id, weekday, title, exercises: [exercise], startedAt: completedAt, finishedAt: completedAt,
      sets: [{ exerciseIndex: 0, setIndex: 0, value: 10, unit: 'reps' as const, loadKg: 20, completedAt }] };
  };
  const recommendation = nextRecoveryReadyWorkout(days, [
    makeSession('older-split', 1, days[0].title, chest, 10),
    makeSession('newer-split', 2, days[1].title, legs, 5),
    makeSession('unplanned', 4, 'Treino avulso', chest, 3),
  ], now);

  expect(recommendation?.mostRecoveredNow?.ready).toBe(true);
  expect(recommendation?.day.title).toBe('Treino A · Peito');
});

test('starts the six-week plan review window with the first session and marks the review due', () => {
  const plan = createTrainingPlan({ goal: 'hypertrophy', frequency: 3, weekdays: [1, 3, 5], setup: 'full_gym', focus: [], experience: 'beginner' }, '2026-10-01T00:00:00Z');
  plan.sessions = [{ id: 'cycle-start', weekday: 0, title: 'Treino A', exercises: [plan.days[0].exercises[0]], startedAt: '2026-10-02T12:00:00Z', finishedAt: '2026-10-02T13:00:00Z', sets: [{ exerciseIndex: 0, setIndex: 0, value: 10, unit: 'reps', loadKg: 20, completedAt: '2026-10-02T12:30:00Z' }] }];
  expect(workoutPlanReview(plan, new Date('2026-11-12T11:59:00Z'))).toMatchObject({ due: false, daysRemaining: 2 });
  expect(workoutPlanReview(plan, new Date('2026-11-13T12:00:00Z'))).toMatchObject({ due: true, daysRemaining: 0 });
});

test('shows the six-week review reminder on the workout overview', async ({ page }) => {
  const plan = createTrainingPlan({ goal: 'hypertrophy', frequency: 3, weekdays: [1, 3, 5], setup: 'full_gym', focus: [], experience: 'beginner' }, '2026-08-01T00:00:00Z');
  plan.sessions = [{ id: 'cycle-start-ui', weekday: 0, title: 'Treino A', exercises: [plan.days[0].exercises[0]], startedAt: '2026-08-02T12:00:00Z', finishedAt: '2026-08-02T13:00:00Z', sets: [{ exerciseIndex: 0, setIndex: 0, value: 10, unit: 'reps', loadKg: 20, completedAt: '2026-08-02T12:30:00Z' }] }];
  await page.addInitScript(value => { sessionStorage.setItem('tuudo.demo', 'true'); localStorage.setItem('tuudo.demo.training-plan.v1', JSON.stringify(value)); }, plan);
  await page.goto('/treinos');
  await expect(page.getByText('Hora de revisar sua ficha')).toBeVisible();
  await expect(page.locator('.wm-plan-review')).toContainText('seis semanas desde o primeiro treino');
});

test('weekly activity and monthly calendar distinguish strength and cardio days', async ({ page }) => {
  const plan = createTrainingPlan({ goal: 'hypertrophy', frequency: 3, weekdays: [1, 3, 5], setup: 'full_gym', focus: [], experience: 'beginner' });
  const today = new Date(2026, 10, 25, 12);
  await page.clock.setFixedTime(today);
  const finishedAt = today.toISOString();
  const day = plan.days[0];
  plan.sessions = [{ id: 'calendar-completed-today', weekday: today.getDay(), title: day.title, exercises: day.exercises, startedAt: finishedAt, finishedAt, sets: [{ exerciseIndex: 0, setIndex: 0, value: 10, unit: 'reps', loadKg: 20, completedAt: finishedAt }] }];
  const strengthOnlyAt = new Date(2026, 10, 23, 12).toISOString();
  plan.sessions.push({ ...plan.sessions[0], id: 'calendar-strength-only', startedAt: strengthOnlyAt, finishedAt: strengthOnlyAt });
  plan.cardio = [
    { id: 'calendar-cardio-only', date: '2026-11-24', mode: 'Corrida', minutes: 20, intensity: 'Moderada' },
    { id: 'calendar-cardio-today', date: '2026-11-25', mode: 'Caminhada', minutes: 15, intensity: 'Leve' },
  ];
  await page.addInitScript(value => {
    sessionStorage.setItem('tuudo.demo', 'true');
    localStorage.setItem('tuudo.demo.training-plan.v1', JSON.stringify(value));
  }, plan);
  await page.goto('/treinos');
  const week = page.getByRole('list', { name: 'Atividade nesta semana' });
  await expect(week.getByRole('listitem')).toHaveCount(7);
  await expect(week.getByRole('listitem', { name: /dia 25, atividade registrada, hoje/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'Navegação interna de treinos' }).getByRole('button', { name: 'Evolução' }).click();
  const calendar = page.getByRole('region', { name: 'Atividade no mês' });
  await expect(calendar.getByRole('listitem', { name: /23 de novembro, Força$/ })).toHaveClass('active strength');
  await expect(calendar.getByRole('listitem', { name: /24 de novembro, Cardio$/ })).toHaveClass('active cardio');
  await expect(calendar.getByRole('listitem', { name: /25 de novembro, Força e cardio, hoje$/ })).toHaveClass('active both today');
  await expect(calendar.getByRole('list', { name: 'Tipos de atividade' }).getByRole('listitem')).toHaveCount(3);
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const markerBounds = await calendar.locator('.wm-calendar-grid .wm-calendar-marker').evaluateAll(markers => markers.every(marker => {
      const bounds = marker.getBoundingClientRect();
      const day = marker.parentElement!;
      const dayBounds = day.getBoundingClientRect();
      const numberBounds = day.firstElementChild!.getBoundingClientRect();
      return bounds.left >= dayBounds.left && bounds.right <= dayBounds.right && bounds.top >= numberBounds.bottom;
    }));
    expect(markerBounds).toBe(true);
  }
  await expect(calendar.getByRole('button', { name: 'Próximo mês' })).toBeDisabled();
  await calendar.getByRole('button', { name: 'Mês anterior' }).click();
  await expect(calendar.getByRole('button', { name: 'Próximo mês' })).toBeEnabled();
  await calendar.getByRole('button', { name: 'Próximo mês' }).click();
  await expect(calendar.locator('.wm-calendar-grid li.today.active')).toHaveCount(1);
});

test('incentives appear on overview and stay out of the evolution page', async ({ page }) => {
  const plan = createTrainingPlan({ goal: 'hypertrophy', frequency: 3, weekdays: [1, 3, 5], setup: 'full_gym', focus: [], experience: 'beginner' });
  await page.addInitScript(value => {
    sessionStorage.setItem('tuudo.demo', 'true');
    localStorage.setItem('tuudo.demo.training-plan.v1', JSON.stringify(value));
  }, plan);
  await page.goto('/treinos');
  const incentives = page.getByRole('region', { name: 'Incentivos de treino' });
  await expect(incentives).toBeVisible();
  await expect(incentives).toContainText('Nível 1');
  await expect(incentives).toContainText('Desafio desta semana');
  await page.getByRole('navigation', { name: 'Navegação interna de treinos' }).getByRole('button', { name: 'Evolução' }).click();
  await expect(page.getByRole('region', { name: 'Incentivos de treino' })).toHaveCount(0);
});

test('body map uses filled anatomical muscle shapes for both views', async ({ page }) => {
  const plan = createTrainingPlan({ goal: 'hypertrophy', frequency: 3, weekdays: [1, 3, 5], setup: 'full_gym', focus: [], experience: 'beginner' });
  await page.addInitScript(value => {
    sessionStorage.setItem('tuudo.demo', 'true');
    localStorage.setItem('tuudo.demo.training-plan.v1', JSON.stringify(value));
  }, plan);
  await page.goto('/treinos?tab=progress');
  const maps = page.locator('.workout-analysis .workout-body-map');
  const secondary = page.getByRole('switch', { name: 'Incluir músculos secundários' });
  const secondaryRow = page.locator('.workout-body-secondary');
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(secondary).not.toBeChecked();
    await expect(secondaryRow).toContainText('Não');
    const aligned = await secondaryRow.evaluate(row => {
      const [label, state, track] = Array.from(row.children, child => child.getBoundingClientRect());
      return label.right <= state.left && state.right <= track.left && track.right <= row.getBoundingClientRect().right;
    });
    expect(aligned).toBe(true);
    await secondaryRow.getByText('Incluir músculos secundários').click();
    await expect(secondary).toBeChecked();
    await expect(secondaryRow).toContainText('Sim');
    await secondary.press('Space');
    await expect(secondary).not.toBeChecked();
  }
  await expect(maps).toHaveCount(2);
  await expect(maps.nth(0).locator('image')).toHaveCount(0);
  await expect(maps.nth(0).locator('.workout-body-muscle')).toHaveCount(86);
  await expect(maps.nth(1).locator('.workout-body-muscle')).toHaveCount(68);
  await expect(maps.nth(0).getByRole('button', { name: 'Peito: 0' }).first()).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Região para detalhes').selectOption('legs');
  await expect(maps.nth(0).getByRole('button', { name: 'Pernas: 0' }).first()).toHaveAttribute('aria-pressed', 'true');
  await expect(maps.nth(0).getByRole('button', { name: 'Peito: 0' }).first()).toHaveAttribute('aria-pressed', 'false');
});

test('personalizes an exercise directly from its workout card and saves its photo and description',async({page})=>{
  const plan=createTrainingPlan({goal:'hypertrophy',frequency:3,weekdays:[1,3,5],setup:'full_gym',focus:[],experience:'beginner'});
  const noPhoto=exerciseLibrary.find(exercise=>!exercise.hasImages)!;
  plan.days[0].exercises[0]={...plan.days[0].exercises[0],name:noPhoto.name,focus:noPhoto.focus};
  await page.addInitScript(value=>{sessionStorage.setItem('tuudo.demo','true');localStorage.setItem('tuudo.demo.training-plan.v1',JSON.stringify(value));},plan);
  await page.goto('/treinos?tab=plan');
  const day=page.locator('.wm-day-card').first();
  const item=day.locator('.wm-exercise-list > div').filter({hasText:noPhoto.name});
  await item.getByText('Ver execução e músculos').click();
  await item.getByRole('button',{name:'Adicionar foto e descrição à ficha'}).click();
  await item.getByLabel('Descrição e instruções').fill('Ajuste o apoio e execute o movimento com controle.');
  await item.getByLabel(`Adicionar foto de ${noPhoto.name}`).setInputFiles('public/exercises/Leg_Press/0.jpg');
  await expect(item.locator('.workout-custom-photo-preview img')).toBeVisible();
  await item.getByRole('button',{name:'Salvar na ficha'}).click();
  await expect(item.getByRole('button',{name:'Editar este exercício da ficha'})).toBeVisible();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('tuudo.demo.training-plan.v1')||'{}'));
  const copy=saved.customExercises[0];
  expect(copy.instructions[0]).toBe('Ajuste o apoio e execute o movimento com controle.');
  expect(copy.imageDataUrl).toMatch(/^data:image\/jpeg;base64,/);
  expect(saved.days[0].exercises[0].customExerciseId).toBe(copy.id);
});

test('planned custom exercises show their registered photo in Fichas', async ({ page }) => {
  const plan = createTrainingPlan({ goal: 'hypertrophy', frequency: 2, weekdays: [0, 1], setup: 'full_gym', experience: 'beginner', focus: [] });
  const name = 'Puxada alta com pegada neutra';
  const imageDataUrl = 'data:image/jpeg;base64,' + readFileSync('public/exercises/V-Bar_Pulldown/0.jpg').toString('base64');
  const custom = { id: 'custom-tuudo-20261122-1', name, focus: 'back', primary: 'Costas', secondary: '', equipment: 'Polia', instructions: [] as string[], source: 'user', category: 'strength', level: 'beginner', hasImages: false, imageDataUrl } as const;
  plan.customExercises = [custom];
  plan.days[0].exercises[0] = { name, focus: 'back', sets: 3, reps: '8–12', restSeconds: 150, customExerciseId: custom.id };
  await page.addInitScript(value => {
    sessionStorage.setItem('tuudo.demo', 'true');
    localStorage.setItem('tuudo.demo.training-plan.v1', JSON.stringify(value));
  }, plan);
  await page.goto('/treinos?tab=plan');
  const thumbnail = page.getByRole('img', { name: 'Demonstração de ' + name });
  await expect(thumbnail).toBeVisible();
  expect(await thumbnail.evaluate((img, expected) => img.getAttribute('src') === expected, imageDataUrl)).toBe(true);
  await expect(thumbnail).toHaveCSS('object-fit', 'contain');
  await thumbnail.locator('..').getByText('Ver execução e músculos').click();
  await expect(page.getByRole('img', { name: 'Foto cadastrada do exercício ' + name })).toBeVisible();
  await page.getByRole('button', { name: 'Iniciar esta ficha' }).first().click();
  const executionPhoto = page.getByRole('img', { name: 'Foto de ' + name });
  await expect(executionPhoto).toBeVisible();
  await page.getByRole('button', { name: 'Mais opções da sessão' }).click();
  const exerciseList = page.getByRole('dialog', { name: 'Lista de exercícios' });
  const sessionThumbnail = exerciseList.getByRole('button', { name: new RegExp(name) }).locator('img');
  await expect(sessionThumbnail).toBeVisible();
  expect(await sessionThumbnail.evaluate((img, expected) => img.getAttribute('src') === expected, imageDataUrl)).toBe(true);
});
