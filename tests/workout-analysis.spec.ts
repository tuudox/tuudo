import { test, expect } from '@playwright/test';
import { analyzeWorkouts, recentWorkoutRange, workoutDate } from '../src/features/workouts/workout-analysis';
import type { WorkoutSession } from '../src/features/workouts/workout-session';

const session:WorkoutSession={id:'test',weekday:1,title:'Teste',startedAt:'2026-10-18T23:00:00Z',finishedAt:'2026-10-19T04:00:00Z',exercises:[{name:'Supino',focus:'chest',sets:4,reps:'10',restSeconds:90}],sets:[
  {exerciseIndex:0,setIndex:0,value:10,unit:'reps',loadKg:20,completedAt:'2026-10-19T01:00:00Z',effort:8},
  {exerciseIndex:0,setIndex:1,value:12,unit:'reps',loadKg:10,completedAt:'2026-10-19T01:05:00Z',kind:'warmup'},
  {exerciseIndex:0,setIndex:2,value:30,unit:'seconds',loadKg:5,completedAt:'2026-10-19T01:10:00Z',effort:6},
  {exerciseIndex:0,setIndex:3,value:10,unit:'reps',loadKg:30,completedAt:'2026-10-19T03:30:00Z'},
]};

test('analysis separates warmup and timed work, counts region frequency once per session',()=>{
  const data=analyzeWorkouts([session,{...session,id:'active',finishedAt:undefined}],'2026-10-18','2026-10-18');
  expect(data).toMatchObject({workouts:1,workSets:2,warmupSets:1,reps:10,seconds:30,volumeKg:200,averageEffort:7});
  expect(data.regions.find(region=>region.value==='chest')).toMatchObject({sets:2,workouts:1,volumeKg:200});
  expect(data.exercises[0]).toMatchObject({sets:2,reps:10,seconds:30,volumeKg:200,maxLoadKg:20});
});

test('period boundaries follow set dates in Sao Paulo including midnight',()=>{
  expect(workoutDate('2026-10-19T01:00:00Z')).toBe('2026-10-18');
  expect(recentWorkoutRange(7,Date.parse('2026-10-19T01:00:00Z'))).toEqual({start:'2026-10-12',end:'2026-10-18'});
  expect(analyzeWorkouts([session],'2026-10-19','2026-10-19').volumeKg).toBe(300);
  expect(analyzeWorkouts([session],'2026-10-20','2026-10-21')).toMatchObject({workouts:0,averageEffort:null});
});
