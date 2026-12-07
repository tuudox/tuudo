import { test, expect } from '@playwright/test';
import { createTrainingPlan, validateTrainingPlan } from '../src/features/workouts/workout-plan';
import { startQuickWorkout, startWorkout, saveWorkoutSession, remainingRest, validateWorkoutSessions, previousWorkoutSet, recordWorkoutSet, updateWorkoutSet, replaceWorkoutExercise } from '../src/features/workouts/workout-session';

const makePlan=()=>createTrainingPlan({goal:'hypertrophy',frequency:3,weekdays:[1,3,5],setup:'full_gym',focus:[],experience:'beginner'});

test('session snapshots its exercises and survives plan serialization',()=>{
  const plan=makePlan();
  const started=startWorkout(plan,1);
  plan.days[0].exercises[0].name='Ficha alterada';
  expect(started.sessions![0].exercises[0].name).not.toBe('Ficha alterada');
  expect(validateTrainingPlan(JSON.parse(JSON.stringify(started)))).toEqual(started);
  expect(()=>startWorkout(started,3)).toThrow('Retome');
});

test('quick workout starts a standalone session without changing the weekly plan',()=>{
  const plan=makePlan();
  const exercise=plan.days[0].exercises[0];
  const quick=startQuickWorkout(plan,[exercise],'2026-10-20T12:00:00Z');
  expect(quick.days).toEqual(plan.days);
  expect(quick.sessions?.[0]).toMatchObject({title:'Treino avulso',weekday:2,exercises:[exercise],sets:[]});
  expect(validateTrainingPlan(quick)).toEqual(quick);
  expect(()=>startQuickWorkout(quick,[exercise],'2026-10-20T12:00:00Z')).toThrow('Retome');
});

test('records sets, finishes a partial workout and preserves previous sessions',()=>{
  const plan=startWorkout(makePlan(),1);
  const session={...plan.sessions![0],sets:[{exerciseIndex:0,setIndex:0,value:12,unit:'reps' as const,loadKg:12.5,completedAt:new Date().toISOString()}],restUntil:Date.now()+90000};
  const saved=saveWorkoutSession(plan,session);
  expect(plan.sessions![0].sets).toEqual([]);
  expect(saved.sessions![0].sets[0].loadKg).toBe(12.5);
  const finished=saveWorkoutSession(saved,{...session,finishedAt:new Date().toISOString(),restUntil:undefined});
  expect(startWorkout(finished,3).sessions).toHaveLength(2);
  expect(validateTrainingPlan(finished)).toEqual(finished);
});

test('records RIR on a set and preserves it in the session history',()=>{
  const session=startWorkout(makePlan(),1).sessions![0];
  const saved=recordWorkoutSet(session,{exerciseIndex:0,setIndex:0,value:10,unit:'reps',loadKg:20,kind:'work',rir:2},Date.parse('2026-10-19T12:00:00Z'));
  expect(saved.sets[0].rir).toBe(2);
  expect(saved.activeExerciseIndex).toBe(0);
  expect(()=>validateWorkoutSessions([saved])).not.toThrow();
});

test('corrects a saved set without changing its slot or duplicating it',()=>{
  const session=startWorkout(makePlan(),1).sessions![0];
  const saved=recordWorkoutSet(session,{exerciseIndex:0,setIndex:0,value:10,unit:'reps',loadKg:20,kind:'work',rir:2},Date.parse('2026-10-19T12:00:00Z'));
  const corrected=updateWorkoutSet(saved,{exerciseIndex:0,setIndex:0,value:12,unit:'reps',loadKg:25,kind:'warmup',rir:1},Date.parse('2026-10-19T12:01:00Z'));
  expect(corrected.sets).toHaveLength(1);
  expect(corrected.sets[0]).toMatchObject({exerciseIndex:0,setIndex:0,value:12,loadKg:25,kind:'warmup',rir:1,completedAt:'2026-10-19T12:00:00.000Z'});
  expect(()=>updateWorkoutSet({...corrected,finishedAt:'2026-10-19T13:00:00Z'},corrected.sets[0])).toThrow('finalizado');
});

test('swapping a partially completed exercise preserves its sets and shifts later set references',()=>{
  const session=startWorkout(makePlan(),1).sessions![0];
  const target=session.exercises[0], later=session.exercises[1];
  session.sets=[
    {exerciseIndex:0,setIndex:0,value:10,unit:'reps',loadKg:20,completedAt:session.startedAt},
    {exerciseIndex:1,setIndex:0,value:12,unit:'reps',loadKg:15,completedAt:session.startedAt},
  ];
  const result=replaceWorkoutExercise(session,0,{name:'Alternativa semelhante',focus:target.focus,sets:target.sets,reps:target.reps,restSeconds:target.restSeconds});
  expect(result.selectedIndex).toBe(1);
  expect(result.session.exercises[0]).toMatchObject({name:target.name,sets:1});
  expect(result.session.exercises[1]).toMatchObject({name:'Alternativa semelhante',sets:target.sets-1});
  expect(result.session.exercises[2].name).toBe(later.name);
  expect(result.session.sets.map(set=>set.exerciseIndex)).toEqual([0,2]);
  expect(()=>validateWorkoutSessions([result.session])).not.toThrow();
});

test('keeps the personal-library link when swapping to a custom exercise during a session',()=>{
  const session=startWorkout(makePlan(),1).sessions![0];
  const replacement={name:'Puxada personalizada',focus:session.exercises[0].focus,sets:3,reps:'8–12',restSeconds:90,customExerciseId:'custom-123e4567-e89b-12d3-a456-426614174000'};
  const result=replaceWorkoutExercise(session,0,replacement);
  expect(result.session.exercises[0]).toMatchObject({name:replacement.name,customExerciseId:replacement.customExerciseId});
});

test('rejects duplicated, invalid or unlinked sets',()=>{
  const session=startWorkout(makePlan(),1).sessions![0];
  const set={exerciseIndex:0,setIndex:0,value:10,unit:'reps' as const,loadKg:0,completedAt:new Date().toISOString()};
  expect(()=>validateWorkoutSessions([{...session,sets:[set,set]}])).toThrow();
  expect(()=>validateWorkoutSessions([{...session,sets:[{...set,loadKg:-1}]}])).toThrow();
  expect(()=>validateWorkoutSessions([{...session,sets:[{...set,exerciseIndex:90}]}])).toThrow();
  expect(()=>validateWorkoutSessions([{...session,sets:[null]}])).toThrow();
  expect(()=>validateWorkoutSessions([session,{...session,id:'another'}])).toThrow();
});

test('rest follows absolute deadline after leaving the screen',()=>{
  expect(remainingRest(91000,1000)).toBe(90);
  expect(remainingRest(91000,90500)).toBe(1);
  expect(remainingRest(91000,95000)).toBe(0);
  expect(remainingRest(undefined,1000)).toBe(0);
});

test('previous performance matches names across reordered exercises and skips warmup',()=>{
  const previous=startWorkout(makePlan(),1,'2026-10-18T12:00:00Z').sessions![0];
  previous.finishedAt='2026-10-18T13:00:00Z';
  previous.sets=[{exerciseIndex:0,setIndex:0,value:10,unit:'reps',loadKg:20,completedAt:previous.startedAt}];
  const current={...previous,id:'current',startedAt:'2026-10-19T12:00:00Z',finishedAt:undefined,sets:[]};
  expect(previousWorkoutSet([previous,current],current,previous.exercises[0].name,0)?.loadKg).toBe(20);
  expect(previousWorkoutSet([previous],current,'Outro exercício',0)).toBeUndefined();
  expect(previousWorkoutSet([previous],current,previous.exercises[0].name,1)).toBeUndefined();
  previous.sets[0].kind='warmup';
  expect(previousWorkoutSet([previous],current,previous.exercises[0].name,0)).toBeUndefined();
});

test('validates optional effort, RIR and kind while supporting old records',()=>{
  const session=startWorkout(makePlan(),1).sessions![0];
  const set={exerciseIndex:0,setIndex:0,value:10,unit:'reps' as const,loadKg:0,completedAt:session.startedAt};
  expect(()=>validateWorkoutSessions([{...session,sets:[set]}])).not.toThrow();
  expect(()=>validateWorkoutSessions([{...session,sets:[{...set,kind:'warmup',effort:4}]}])).not.toThrow();
  expect(()=>validateWorkoutSessions([{...session,sets:[{...set,rir:0}]}])).not.toThrow();
  expect(()=>validateWorkoutSessions([{...session,sets:[{...set,rir:2}]}])).not.toThrow();
  expect(()=>validateWorkoutSessions([{...session,sets:[{...set,effort:11}]}])).toThrow();
  expect(()=>validateWorkoutSessions([{...session,sets:[{...set,rir:11}]}])).toThrow();
  expect(()=>validateWorkoutSessions([{...session,sets:[{...set,rir:-1}]}])).toThrow();
  expect(()=>validateWorkoutSessions([{...session,sets:[{...set,kind:'invalid'}]}])).toThrow();
});
