import { test, expect } from '@playwright/test';
import { targetProgress, validateWorkoutTargets, type WorkoutTarget } from '../src/features/workouts/workout-targets';
import { createTrainingPlan, validateTrainingPlan } from '../src/features/workouts/workout-plan';
import type { WorkoutSession } from '../src/features/workouts/workout-session';
import { validateCardio, type CardioEntry } from '../src/features/workouts/cardio';
const goal:WorkoutTarget={id:'goal',type:'load',start:'2026-10-01',deadline:'2026-10-31',initial:10,target:20,exercise:'Supino',minimumReps:8};
const session:WorkoutSession={id:'session',weekday:1,title:'Treino',startedAt:'2026-10-18T12:00:00Z',finishedAt:'2026-10-18T13:00:00Z',exercises:[{name:'Supino',focus:'chest',sets:2,reps:'8',restSeconds:90}],sets:[{exerciseIndex:0,setIndex:0,value:8,unit:'reps',loadKg:15,completedAt:'2026-10-18T12:30:00Z'}]};
test('cardio goals sum minutes in period without counting strength workouts',()=>{
  const entry:CardioEntry={id:'cardio',date:'2026-10-18',mode:'Caminhada',minutes:30,intensity:'Moderada'};
  const goal:WorkoutTarget={id:'minutes',type:'cardio_minutes',start:'2026-10-01',deadline:'2026-10-31',initial:0,target:90};
  validateCardio([entry]);validateWorkoutTargets([goal]);
  expect(targetProgress(goal,[session],'2026-10-19',[entry,{...entry,id:'old',date:'2026-09-30'}]).current).toBe(30);
  expect(targetProgress(goal,[],'2026-10-17',[entry]).current).toBe(0);
  for(const patch of [{minutes:0},{distanceKm:-1},{date:'2026-02-30'}])expect(()=>validateCardio([{...entry,...patch}])).toThrow();
  expect(()=>validateCardio([entry,entry])).toThrow();
});
test('load progress respects repetitions, date, completion and work sets',()=>{
  expect(targetProgress(goal,[session],'2026-10-19')).toMatchObject({current:15,percent:50,status:'Em andamento'});
  expect(targetProgress(goal,[{...session,finishedAt:undefined}],'2026-10-19').current).toBe(10);
  for(const patch of [{value:7},{kind:'warmup' as const},{unit:'seconds' as const}])expect(targetProgress(goal,[{...session,sets:[{...session.sets[0],...patch}]}],'2026-10-19').current).toBe(10);
  expect(targetProgress(goal,[session],'2026-10-17').current).toBe(10);
  expect(targetProgress(goal,[session],'2026-11-01').status).toBe('Prazo encerrado');
});
test('workout count counts a session once and only with working sets',()=>{
  const target:WorkoutTarget={...goal,type:'workouts',initial:0,target:2};
  expect(targetProgress(target,[session],'2026-10-19')).toMatchObject({current:1,percent:50});
  expect(targetProgress(target,[session,{...session,id:'second'}],'2026-10-19').status).toBe('Alcançada');
  expect(targetProgress(target,[{...session,sets:[]}],'2026-10-19').current).toBe(0);
});
test('targets validate before persistence and survive backup-compatible plan serialization',()=>{
  expect(()=>validateWorkoutTargets([goal])).not.toThrow();
  for(const patch of [{target:10},{deadline:'2026-02-30'},{minimumReps:0},{start:'2026-11-01'}])expect(()=>validateWorkoutTargets([{...goal,...patch}])).toThrow();
  expect(()=>validateWorkoutTargets([goal,goal])).toThrow();
  expect(()=>validateWorkoutTargets([{...goal,archived:true}])).not.toThrow();
  expect(()=>validateWorkoutTargets([{...goal,archived:'yes'}])).toThrow();
  const plan={...createTrainingPlan({goal:'strength',frequency:2,weekdays:[1,4],setup:'full_gym',focus:[],experience:'beginner'}),targets:[goal]};
  expect(validateTrainingPlan(JSON.parse(JSON.stringify(plan))).targets).toEqual([goal]);
});
