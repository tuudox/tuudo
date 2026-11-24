import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { customExercisesAsLibrary, exerciseLibrary, filterExercises, findLibraryExercise, findPlannedExercise, isStrengthExercise, loadExerciseLibrary } from '../src/features/workouts/exercise-library';

test.beforeAll(async()=>{await loadExerciseLibrary();});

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
  expect(filterExercises('legpress', '').map(exercise => exercise.name)).toContain('Leg press');
  expect(filterExercises('leg press 45', '').map(exercise => exercise.name)).toContain('Leg press');
  expect(filterExercises('LEG PRESS 45º', '').map(exercise => exercise.name)).toContain('Leg press');
  expect(filterExercises('legpress45', '').map(exercise => exercise.name)).toContain('Leg press');
  expect(filterExercises('ELEVACAO LATERAL NA MAQUINA', '').map(exercise => exercise.name)).toContain('Elevação lateral na máquina');
  expect(findLibraryExercise('cadeira abdutora')?.id).toBe('Thigh_Abductor');
  expect(filterExercises('abdutora', '').map(exercise => exercise.id)).toContain('Thigh_Abductor');
  expect(filterExercises('cadeira extensora', 'legs').map(exercise => exercise.name)).toContain('Cadeira extensora');
  expect(filterExercises('pulley frente', 'back').length).toBeGreaterThan(0);
  expect(filterExercises('inexistente', '')).toEqual([]);
  expect(findLibraryExercise('Supino com halteres')?.id).toBe('Dumbbell_Bench_Press');
  expect(findLibraryExercise('Supino na máquina')).toBeUndefined();
});

test('manual workout picker includes curated illustrated exercises and resistance categories', () => {
  const selectable=exerciseLibrary.filter(isStrengthExercise);
  expect(selectable.some(exercise=>exercise.id==='Dumbbell_Bench_Press'&&exercise.hasImages!==false)).toBe(true);
  expect(selectable.some(exercise=>exercise.category==='powerlifting')).toBe(true);
  expect(selectable.some(exercise=>exercise.category==='olympic weightlifting')).toBe(true);
  expect(selectable.some(exercise=>exercise.category==='cardio')).toBe(false);
  expect(selectable.some(exercise=>exercise.category==='stretching')).toBe(false);
});

test('gym synonyms find common machines and distinguish the floor bicycle exercise from an air bike', () => {
  expect(findLibraryExercise('Leg Press 45º')?.id).toBe('Leg_Press');
  expect(findLibraryExercise('LEG-PRESS 45')?.id).toBe('Leg_Press');
  expect(findLibraryExercise('cadeira abdutora')?.id).toBe('Thigh_Abductor');
  expect(findLibraryExercise('mesa flexora')?.id).toBe('Lying_Leg_Curls');
  expect(findLibraryExercise('máquina de supino inclinado')?.id).toBe('Leverage_Incline_Chest_Press');
  const bicycle=exerciseLibrary.find(exercise=>exercise.id==='Air_Bike');
  expect(bicycle?.name).toBe('Abdominal bicicleta');
  expect(bicycle?.aliases).not.toContain('Air Bike');
  expect(findLibraryExercise('Air Bike')).toBeUndefined();
});

test('adds Portuguese wger machine variations with visible license metadata', () => {
  const lateralMachine=findLibraryExercise('Elevação lateral na máquina');
  expect(lateralMachine?.id).toBe('wger-1654');
  expect(lateralMachine?.equipment).toBe('Máquina');
  expect(lateralMachine?.source).toBe('wger');
  expect(lateralMachine?.licenseUrl).toContain('creativecommons.org');
  expect(filterExercises('Graviton','back').map(item=>item.id)).toContain('wger-477');
  expect(isStrengthExercise(exerciseLibrary.find(item=>item.id==='wger-994')!)).toBe(false);
  expect(isStrengthExercise(exerciseLibrary.find(item=>item.id==='wger-983')!)).toBe(false);
});

test('personal exercises with descriptions and photos can be searched and displayed',()=>{
  const personal=customExercisesAsLibrary([{id:'custom-123e4567-e89b-12d3-a456-426614174000',name:'Puxada da minha academia',focus:'back',equipment:'Máquina',primary:'Costas',secondary:'',instructions:['Puxe a barra até o peito com controle.'],imageDataUrl:'data:image/jpeg;base64,AA==',source:'user',category:'strength',level:'intermediate',hasImages:false}]);
  expect(filterExercises('puxada minha academia','', [...exerciseLibrary,...personal])).toMatchObject([{id:'custom-123e4567-e89b-12d3-a456-426614174000',imageDataUrl:'data:image/jpeg;base64,AA==',instructions:['Puxe a barra até o peito com controle.']}]);
  expect(isStrengthExercise(personal[0])).toBe(true);
});

test('reuses a personal photo by exercise name when the workout row has no linked custom ID',()=>{
  const custom={id:'custom-123e4567-e89b-12d3-a456-426614174000',name:'Puxada frontal',focus:'back' as const,equipment:'Polia alta',primary:'Costas',secondary:'',instructions:['Puxe a barra com controle.'],imageDataUrl:'data:image/jpeg;base64,AA==',source:'user' as const,category:'strength' as const,level:'intermediate' as const,hasImages:false};
  expect(findPlannedExercise('puxada frontal',undefined,[custom])).toMatchObject({id:custom.id,imageDataUrl:custom.imageDataUrl});
});
