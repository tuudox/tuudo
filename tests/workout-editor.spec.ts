import { test, expect } from '@playwright/test';
import { createTrainingPlan, validateTrainingPlan } from '../src/features/workouts/workout-plan';
import { replaceWorkoutDay } from '../src/features/workouts/workout-day-actions';

const makePlan = () => createTrainingPlan({ goal:'hypertrophy', frequency:3, weekdays:[1,3,5], setup:'full_gym', focus:[], experience:'beginner' });

test('editing one day preserves all other days and profile and survives serialization', () => {
  const plan = makePlan();
  const original = JSON.stringify(plan);
  const day = { ...plan.days[0], title:'Minha ficha', exercises:[{ name:'Prancha', focus:'core' as const, sets:4, reps:'30 s', restSeconds:45 }] };
  const next = replaceWorkoutDay(plan, day);
  expect(next.days[0]).toMatchObject({ title:'Minha ficha', focus:['core'], exercises:day.exercises });
  expect(next.days.slice(1)).toEqual(plan.days.slice(1));
  expect(next.profile).toEqual(plan.profile);
  expect(JSON.stringify(plan)).toBe(original);
  expect(validateTrainingPlan(JSON.parse(JSON.stringify(next)))).toEqual(next);
});

test('rejects invalid drafts instead of overwriting the saved plan', () => {
  const plan = makePlan();
  expect(() => replaceWorkoutDay(plan, { ...plan.days[0], title:' ' })).toThrow();
  expect(() => replaceWorkoutDay(plan, { ...plan.days[0], exercises:[] })).toThrow();
  expect(() => replaceWorkoutDay(plan, { ...plan.days[0], exercises:[{ ...plan.days[0].exercises[0], sets:0 }] })).toThrow();
  expect(() => replaceWorkoutDay(plan, { ...plan.days[0], exercises:[{ ...plan.days[0].exercises[0], restSeconds:601 }] })).toThrow();
  expect(() => replaceWorkoutDay(plan, { ...plan.days[0], exercises:Array(13).fill(plan.days[0].exercises[0]) })).toThrow();
  expect(() => replaceWorkoutDay(plan, { ...plan.days[0], weekday:99 })).toThrow();
});
