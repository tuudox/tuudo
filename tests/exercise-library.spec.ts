import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { exerciseLibrary, filterExercises, findLibraryExercise } from '../src/features/workouts/exercise-library';

test('localized catalog has both local demonstration images and instructions', () => {
  expect(new Set(exerciseLibrary.map(exercise => exercise.id)).size).toBe(exerciseLibrary.length);
  for (const exercise of exerciseLibrary) {
    expect(exercise.instructions.length).toBeGreaterThan(0);
    if(exercise.hasImages!==false)for (const frame of [0, 1]) expect(existsSync(`public/exercises/${exercise.id}/${frame}.jpg`)).toBe(true);
  }
});

test('search handles accents, muscle and equipment with region filters', () => {
  expect(filterExercises('biceps', 'arms').map(exercise => exercise.name)).toContain('Rosca com halteres');
  expect(filterExercises('halteres', 'chest').map(exercise => exercise.name)).toContain('Supino com halteres');
  expect(filterExercises('inexistente', '')).toEqual([]);
  expect(findLibraryExercise('Supino com halteres')?.id).toBe('Dumbbell_Bench_Press');
  expect(findLibraryExercise('Supino na máquina')).toBeUndefined();
});
