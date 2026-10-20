import { test, expect } from '@playwright/test';
import { createCardioOnlyPlan, createTrainingPlan, validateTrainingPlan } from '../src/features/workouts/workout-plan';

const profile = {
  goal: 'strength' as const,
  frequency: 4,
  weekdays: [1, 2, 4, 6],
  setup: 'home_weights' as const,
  focus: ['back', 'legs'] as const,
  experience: 'intermediate' as const,
};

test('suggests a four-day upper/lower split on the selected weekdays', () => {
  const plan = createTrainingPlan({ ...profile, focus: [...profile.focus] }, '2026-10-18T00:00:00.000Z');
  expect(plan.split).toBe('Superior e inferior · 4 dias');
  expect(plan.days.map(day => day.weekday)).toEqual([1, 2, 4, 6]);
  expect(plan.days[0].exercises.every(exercise => exercise.sets >= 3 && exercise.reps === '5–8')).toBe(true);
  expect(validateTrainingPlan(plan)).toEqual(plan);
});

test('creates a valid cardio-only activity plan without a fake strength workout',()=>{
  const plan=createCardioOnlyPlan(new Date('2026-10-20T12:00:00Z'));
  expect(plan.cardioOnly).toBe(true);
  expect(plan.days[0].exercises).toEqual([]);
  expect(plan.cardioSettings).toEqual({weeklyDaysTarget:3,weeklyMinutesTarget:90});
  expect(validateTrainingPlan(plan)).toEqual(plan);
});

test('bodyweight plan uses exercises that need no weights or extra equipment', () => {
  const plan = createTrainingPlan({ ...profile, frequency: 3, weekdays: [1, 3, 5], setup: 'bodyweight', focus: [] }, '2026-10-18T00:00:00.000Z');
  expect(plan.days.flatMap(day => day.exercises).some(exercise => /elástico|halter|polia|máquina/i.test(exercise.name))).toBe(false);
});

test('honors every selected priority and accepts more than three regions', () => {
  const plan = createTrainingPlan({ ...profile, focus: ['chest', 'back', 'legs', 'glutes'] });
  expect(validateTrainingPlan(plan)).toEqual(plan);
  for (const day of plan.days) {
    for (const exercise of day.exercises) {
      expect(exercise.sets).toBe(plan.profile.focus.includes(exercise.focus) ? 4 : 3);
    }
  }
});

test('whole body uses a balanced plan without extra priority sets', () => {
  const plan = createTrainingPlan({ ...profile, focus: [] });
  expect(validateTrainingPlan(plan)).toEqual(plan);
  expect(plan.days.flatMap(day => day.exercises).every(exercise => exercise.sets === 3)).toBe(true);
  expect(new Set(plan.days.flatMap(day => day.focus)).size).toBe(7);
});

test('rejects profile and plan day mismatches', () => {
  expect(() => createTrainingPlan({ ...profile, weekdays: [1, 2] })).toThrow('dias de treino');
  const plan = createTrainingPlan({ ...profile, focus: [...profile.focus] }, '2026-10-18T00:00:00.000Z');
  plan.days[0].weekday = 0;
  expect(() => validateTrainingPlan(plan)).toThrow('não correspondem');
});

test('caps profile measures and limitations at meaningful valid values', () => {
  const plan = createTrainingPlan({ ...profile, focus: [...profile.focus], weightKg: 82, heightCm: 178, limitations: 'Evitar corrida' }, '2026-10-18T00:00:00.000Z');
  expect(validateTrainingPlan(plan).profile).toMatchObject({ weightKg: 82, heightCm: 178, limitations: 'Evitar corrida' });
  expect(() => validateTrainingPlan({ ...plan, profile: { ...plan.profile, focus: ['legs', 'legs'] } })).toThrow('inválido');
});
