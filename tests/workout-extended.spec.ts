import {test,expect} from '@playwright/test';
import {validateBodyMeasures} from '../src/features/workouts/body-progress';
import {quickWorkout,estimatedDaySeconds,progressionCandidates} from '../src/features/workouts/workout-adaptation';
import {createTrainingPlan,validateTrainingPlan} from '../src/features/workouts/workout-plan';
import {targetProgress,validateWorkoutTargets,type WorkoutTarget} from '../src/features/workouts/workout-targets';
import {analyzeWorkouts} from '../src/features/workouts/workout-analysis';
import {createPersonalizedPlan} from '../src/features/workouts/personalized-plan';
import {findLibraryExercise} from '../src/features/workouts/exercise-library';
const plan=()=>createTrainingPlan({goal:'hypertrophy',frequency:3,weekdays:[1,3,5],setup:'full_gym',focus:[],experience:'beginner'});

test('measurement validation handles photos, invalid dates, duplicates and backup round trip',()=>{
  const measure={id:'measure',date:'2026-10-19',weightKg:82.5,waistCm:90};
  expect(()=>validateBodyMeasures([measure])).not.toThrow();
  for(const patch of [{weightKg:-1},{date:'2026-02-30'},{photo:'https://example.com/private.jpg'}])expect(()=>validateBodyMeasures([{...measure,...patch}])).toThrow();
  expect(()=>validateBodyMeasures([measure,measure])).toThrow();
  expect(validateTrainingPlan(JSON.parse(JSON.stringify({...plan(),measures:[measure]}))).measures).toEqual([measure]);
});

test('photo progress records accept three or four named angles and preserve older single photos',()=>{
  const photo='data:image/jpeg;base64,YQ==';
  expect(()=>validateBodyMeasures([{id:'photos',date:'2026-10-19',photos:{front:photo,back:photo,left:photo}}])).not.toThrow();
  expect(()=>validateBodyMeasures([{id:'photos',date:'2026-10-19',photos:{front:photo,back:photo,left:photo,right:photo}}])).not.toThrow();
  expect(()=>validateBodyMeasures([{id:'legacy',date:'2026-10-19',photo}])).not.toThrow();
  expect(()=>validateBodyMeasures([{id:'photos',date:'2026-10-19',photos:{front:photo,back:photo}}])).toThrow();
});

test('quick workouts preserve original plan and fit estimated time budget',()=>{
  const day=plan().days[0];const original=JSON.stringify(day);
  const quick=quickWorkout(day,20);
  expect(estimatedDaySeconds(quick)).toBeLessThanOrEqual(1200);
  expect(quick.exercises.length).toBeGreaterThan(0);
  expect(JSON.stringify(day)).toBe(original);
  expect(()=>quickWorkout(day,0)).toThrow();
});

test('personalized plans exclude exact names, respect explicit gear and reject impossible matches',()=>{
  const profile={...plan().profile,equipment:['Peso corporal'],excludedExercises:['Prancha'],minutes:20};
  const result=createPersonalizedPlan(profile);
  expect(result.days.flatMap(day=>day.exercises).some(exercise=>exercise.name==='Prancha')).toBe(false);
  expect(result.days.every(day=>estimatedDaySeconds(day)<=1200)).toBe(true);
  const generated=createPersonalizedPlan(plan().profile);
  const generatedExercises=generated.days.flatMap(day=>day.exercises);
  expect(generatedExercises.every(exercise=>findLibraryExercise(exercise.name))).toBe(true);
  expect(generatedExercises.some(exercise=>findLibraryExercise(exercise.name)?.hasImages!==false)).toBe(true);
  expect(()=>createPersonalizedPlan({...profile,equipment:['Equipamento inexistente']})).toThrow();
});

test('measurement and weekly cardio goals calculate their own periods',()=>{
  const goal:WorkoutTarget={id:'weight',type:'measurement',measurementField:'weightKg',start:'2026-10-01',deadline:'2026-10-31',initial:90,target:80};
  validateWorkoutTargets([goal]);
  expect(targetProgress(goal,[],'2026-10-19',[],[{id:'m',date:'2026-10-18',weightKg:85}])).toMatchObject({current:85,percent:50});
  const weekly:WorkoutTarget={id:'w',type:'cardio_minutes',weekly:true,start:'2026-10-01',deadline:'2026-10-31',initial:0,target:60};
  const entries=[{id:'old',date:'2026-10-18',mode:'Caminhada' as const,minutes:30,intensity:'Leve' as const},{id:'new',date:'2026-10-19',mode:'Caminhada' as const,minutes:20,intensity:'Leve' as const}];
  expect(targetProgress(weekly,[],'2026-10-19',entries).current).toBe(20);
});

test('secondary participation does not duplicate volume or total work sets',()=>{
  const state=plan();state.days[0].exercises=[{name:'Supino com halteres',focus:'chest',sets:1,reps:'8–12',restSeconds:90}];
  const session={id:'s',weekday:1,title:'Teste',startedAt:'2026-10-19T12:00:00Z',finishedAt:'2026-10-19T13:00:00Z',exercises:state.days[0].exercises,sets:[{exerciseIndex:0,setIndex:0,value:12,unit:'reps' as const,loadKg:20,completedAt:'2026-10-19T12:10:00Z'}]};
  const data=analyzeWorkouts([session],'2026-10-19','2026-10-19',true);
  expect(data.workSets).toBe(1);expect(data.volumeKg).toBe(240);
  expect(data.regions.find(area=>area.value==='arms')).toMatchObject({sets:1,workouts:1,volumeKg:0});
  state.sessions=[session,{...session,id:'s2'}];expect(progressionCandidates(state)).toContain('Supino com halteres');
  state.sessions[1].soreness=3;
  expect(progressionCandidates(state)).not.toContain('Supino com halteres');
});
