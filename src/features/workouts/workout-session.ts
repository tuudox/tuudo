import { quickWorkout } from './workout-adaptation';
import type { PlannedWorkoutDay, TrainingPlan } from './workout-plan';

export type CompletedSet = { exerciseIndex:number; setIndex:number; value:number; unit:'reps'|'seconds'; loadKg:number; completedAt:string; kind?:'work'|'warmup'; effort?:number; rir?:number };
export type WorkoutSession = { id:string; weekday:number; title:string; exercises:PlannedWorkoutDay['exercises']; startedAt:string; finishedAt?:string; sets:CompletedSet[]; pausedRestSeconds?:number; fatigue?:number; soreness?:number; restUntil?:number; activeExerciseIndex?:number };

export function validateWorkoutSessions(value: unknown): asserts value is WorkoutSession[] {
  if (!Array.isArray(value) || value.length > 5000) throw new Error('Histórico de treinos inválido.');
  const ids = new Set<string>();
  for (const session of value as WorkoutSession[]) {
    if (!session || typeof session.id !== 'string' || !session.id || ids.has(session.id) || !Number.isInteger(session.weekday) || session.weekday < 0 || session.weekday > 6 || typeof session.title !== 'string' || session.title.length > 100 || !Number.isFinite(Date.parse(session.startedAt)) || (session.finishedAt !== undefined && (!Number.isFinite(Date.parse(session.finishedAt)) || Date.parse(session.finishedAt)<Date.parse(session.startedAt))) || (session.restUntil !== undefined && (!Number.isFinite(session.restUntil) || session.restUntil < 0)) || !Array.isArray(session.exercises) || !session.exercises.length || session.exercises.length > 24 || !Array.isArray(session.sets)) throw new Error('Histórico de treinos inválido.');
    if(session.activeExerciseIndex!==undefined&&(!Number.isInteger(session.activeExerciseIndex)||session.activeExerciseIndex<0||session.activeExerciseIndex>=session.exercises.length))throw new Error('Exercício atual do treino inválido.');
    for(const score of [session.fatigue,session.soreness])if(score!==undefined&&(!Number.isInteger(score)||score<0||score>10))throw new Error('Avaliação do treino inválida.');
    if(session.pausedRestSeconds!==undefined&&(!Number.isInteger(session.pausedRestSeconds)||session.pausedRestSeconds<0||session.pausedRestSeconds>86400))throw new Error('Descanso pausado inválido.');
    ids.add(session.id);
    for (const exercise of session.exercises) if (!exercise || typeof exercise.name !== 'string' || !exercise.name.trim() || exercise.name.length>100 || !['chest','back','shoulders','arms','legs','glutes','core'].includes(exercise.focus) || !Number.isInteger(exercise.sets) || exercise.sets<1 || exercise.sets>8 || typeof exercise.reps !== 'string' || exercise.reps.length>20 || !Number.isInteger(exercise.restSeconds) || exercise.restSeconds<0 || exercise.restSeconds>600) throw new Error('Exercício do histórico inválido.');
    for(const exercise of session.exercises)if(exercise.loadKg!==undefined&&(!Number.isFinite(exercise.loadKg)||exercise.loadKg<0||exercise.loadKg>2000))throw new Error('Carga planejada inválida.');
    const keys = new Set<string>();
    for (const set of session.sets) {
      if (!set) throw new Error('Série registrada inválida.');
      if (set.kind!==undefined&&!['work','warmup'].includes(set.kind) || set.effort!==undefined&&(!Number.isInteger(set.effort)||set.effort<1||set.effort>10) || set.rir!==undefined&&(!Number.isInteger(set.rir)||set.rir<0||set.rir>10)) throw new Error('Tipo, esforço ou RIR da série inválido.');
      const key = `${set.exerciseIndex}:${set.setIndex}`;
      if (!set || !Number.isInteger(set.exerciseIndex) || !session.exercises[set.exerciseIndex] || !Number.isInteger(set.setIndex) || set.setIndex<0 || set.setIndex>=session.exercises[set.exerciseIndex].sets || keys.has(key) || !Number.isInteger(set.value) || set.value<1 || set.value>36000 || !['reps','seconds'].includes(set.unit) || !Number.isFinite(set.loadKg) || set.loadKg<0 || set.loadKg>2000 || !Number.isFinite(Date.parse(set.completedAt))) throw new Error('Série registrada inválida.');
      keys.add(key);
    }
  }
  if ((value as WorkoutSession[]).filter(session=>!session.finishedAt).length>1) throw new Error('Há mais de um treino em andamento.');
}

function normalizeWorkoutExerciseName(value:string){return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().toLocaleLowerCase('pt-BR');}

function lastCompletedWorkSetCount(sessions:WorkoutSession[],startedAt:string,name:string){
  const target=normalizeWorkoutExerciseName(name);
  const previous=sessions.filter(session=>session.finishedAt&&Date.parse(session.startedAt)<=Date.parse(startedAt)&&session.exercises.some((exercise,index)=>normalizeWorkoutExerciseName(exercise.name)===target&&session.sets.some(set=>set.exerciseIndex===index&&set.kind!=='warmup'))).slice().sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt))[0];
  if(!previous)return 0;
  const exerciseIndexes=previous.exercises.flatMap((exercise,index)=>normalizeWorkoutExerciseName(exercise.name)===target?[index]:[]);
  return Math.max(0,...previous.sets.filter(set=>exerciseIndexes.includes(set.exerciseIndex)&&set.kind!=='warmup').map(set=>set.setIndex+1));
}

/** Keeps the open workout aligned with an edited plan while retaining every recorded set. */
export function syncWorkoutSessionWithDay(session:WorkoutSession,day:PlannedWorkoutDay):WorkoutSession{
  const exercises=structuredClone(day.exercises),used=new Set<number>(),oldToNew=new Map<number,number>();
  const setsByExercise=new Map<number,CompletedSet[]>();
  for(const set of session.sets){const items=setsByExercise.get(set.exerciseIndex)||[];items.push(set);setsByExercise.set(set.exerciseIndex,items);}
  for(let oldIndex=0;oldIndex<session.exercises.length;oldIndex++){
    const old=session.exercises[oldIndex],oldName=normalizeWorkoutExerciseName(old.name);
    const matching=exercises.findIndex((item,index)=>!used.has(index)&&(old.customExerciseId&&item.customExerciseId?old.customExerciseId===item.customExerciseId:normalizeWorkoutExerciseName(item.name)===oldName&&item.focus===old.focus));
    const completed=setsByExercise.get(oldIndex)||[];
    if(matching>=0){
      used.add(matching);oldToNew.set(oldIndex,matching);
      if(completed.length)exercises[matching]={...exercises[matching],sets:Math.max(exercises[matching].sets,...completed.map(set=>set.setIndex+1))};
    }else if(completed.length){
      const historyIndex=exercises.length;
      exercises.push({...old,sets:Math.max(old.sets,...completed.map(set=>set.setIndex+1))});
      oldToNew.set(oldIndex,historyIndex);
    }
  }
  const sets=session.sets.flatMap(set=>{const exerciseIndex=oldToNew.get(set.exerciseIndex);return exerciseIndex===undefined?[]:[{...set,exerciseIndex}];});
  let activeExerciseIndex=session.activeExerciseIndex===undefined?undefined:oldToNew.get(session.activeExerciseIndex);
  if(activeExerciseIndex===undefined||sets.filter(set=>set.exerciseIndex===activeExerciseIndex).length>=exercises[activeExerciseIndex]?.sets){
    activeExerciseIndex=exercises.findIndex((exercise,index)=>sets.filter(set=>set.exerciseIndex===index).length<exercise.sets);
    if(activeExerciseIndex<0)activeExerciseIndex=undefined;
  }
  const next={...session,title:day.title,exercises,sets,activeExerciseIndex};
  validateWorkoutSessions([next]);
  return next;
}

export function startWorkout(plan:TrainingPlan, weekday:number, now=new Date().toISOString(),quickMinutes?:number):TrainingPlan {
  if (plan.sessions?.some(session=>!session.finishedAt)) throw new Error('Retome ou encerre o treino em andamento.');
  const regular = plan.days.find(item=>item.weekday===weekday);
  const day = regular&&quickMinutes?quickWorkout(regular,quickMinutes):regular;
  if (!day || !day.exercises.length) throw new Error('A ficha precisa ter exercícios.');
  const history=plan.sessions||[];
  const exercises=structuredClone(day.exercises).map(exercise=>({...exercise,sets:Math.max(exercise.sets,...(quickMinutes?[]:[lastCompletedWorkSetCount(history,now,exercise.name)]))}));
  const session:WorkoutSession = {id:crypto.randomUUID(),weekday,title:day.title,exercises,startedAt:now,sets:[]};
  const sessions=[...history,session];validateWorkoutSessions(sessions);
  return {...plan,sessions};
}

export function startQuickWorkout(plan:TrainingPlan, exercises:PlannedWorkoutDay['exercises'], now=new Date().toISOString()):TrainingPlan {
  if(plan.sessions?.some(session=>!session.finishedAt))throw new Error('Retome ou encerre o treino em andamento.');
  if(!Array.isArray(exercises)||!exercises.length||exercises.length>8)throw new Error('Escolha de 1 a 8 exercícios para o treino avulso.');
  const weekday=new Date(now).getDay();
  const session:WorkoutSession={id:crypto.randomUUID(),weekday,title:'Treino avulso',exercises:structuredClone(exercises),startedAt:now,sets:[]};
  validateWorkoutSessions([...(plan.sessions||[]),session]);
  return {...plan,sessions:[...(plan.sessions||[]),session]};
}

export function saveWorkoutSession(plan:TrainingPlan, session:WorkoutSession):TrainingPlan {
  validateWorkoutSessions([session]);
  if (!plan.sessions?.some(item=>item.id===session.id)) throw new Error('Treino não encontrado.');
  return {...plan,sessions:plan.sessions.map(item=>item.id===session.id?session:item)};
}

export function replaceWorkoutExercise(session:WorkoutSession,exerciseIndex:number,replacement:PlannedWorkoutDay['exercises'][number]){
  const current=session.exercises[exerciseIndex];
  if(!current||!replacement.name.trim()||current.name===replacement.name)throw new Error('Escolha outro exercício para fazer a troca.');
  const completed=session.sets.filter(set=>set.exerciseIndex===exerciseIndex);
  const nextExercise:PlannedWorkoutDay['exercises'][number]={name:replacement.name,focus:replacement.focus,sets:current.sets,reps:current.reps,restSeconds:current.restSeconds,...(replacement.customExerciseId?{customExerciseId:replacement.customExerciseId}:{})};
  let exercises=[...session.exercises],sets=[...session.sets],selectedIndex=exerciseIndex;
  if(completed.length){
    if(session.exercises.length>=24)throw new Error('Este treino chegou ao limite de exercícios para preservar as séries já feitas.');
    const previousSetCount=Math.max(...completed.map(set=>set.setIndex+1));
    const remainingSets=Math.max(1,current.sets-completed.length);
    exercises.splice(exerciseIndex,1,{...current,sets:previousSetCount},{...nextExercise,sets:remainingSets});
    sets=sets.map(set=>set.exerciseIndex>exerciseIndex?{...set,exerciseIndex:set.exerciseIndex+1}:set);
    selectedIndex=exerciseIndex+1;
  }else{
    exercises[exerciseIndex]=nextExercise;
  }
  return {session:{...session,exercises,sets,restUntil:undefined,pausedRestSeconds:undefined,activeExerciseIndex:selectedIndex},selectedIndex};
}

export const remainingRest = (until:number|undefined, now:number) => Math.max(0,Math.ceil(((until||0)-now)/1000));

export function recordWorkoutSet(session:WorkoutSession,set:Omit<CompletedSet,'completedAt'>,now=Date.now()):WorkoutSession{
  if(session.finishedAt||session.pausedRestSeconds!==undefined)throw new Error('Retome um treino ativo antes de registrar uma série.');
  const restSeconds=session.exercises[set.exerciseIndex]?.restSeconds||0;
  const sets=[...session.sets,{...set,completedAt:new Date(now).toISOString()}];
  const total=session.exercises.reduce((sum,exercise)=>sum+exercise.sets,0);
  const next={...session,sets,activeExerciseIndex:set.exerciseIndex,restUntil:sets.length<total&&restSeconds>0?now+restSeconds*1000:undefined};
  validateWorkoutSessions([next]);return next;
}

export function updateWorkoutSet(session:WorkoutSession,set:Omit<CompletedSet,'completedAt'>,_now=Date.now()):WorkoutSession{
  if(session.finishedAt)throw new Error('Não é possível editar uma série de um treino finalizado.');
  const exists=session.sets.some(item=>item.exerciseIndex===set.exerciseIndex&&item.setIndex===set.setIndex);
  if(!exists)throw new Error('A série que você quer editar não foi encontrada.');
  // Correcting reps/load must not make an old set look newly performed to
  // muscle recovery calculations. Keep the original completion timestamp.
  const next={...session,sets:session.sets.map(item=>item.exerciseIndex===set.exerciseIndex&&item.setIndex===set.setIndex?{...item,...set,completedAt:item.completedAt}:item)};
  validateWorkoutSessions([next]);
  return next;
}

export function previousWorkoutSet(history:WorkoutSession[], current:WorkoutSession, name:string, setIndex:number):CompletedSet|undefined {
  const target=normalizeWorkoutExerciseName(name);
  const sessions=history.filter(session=>session.id!==current.id&&session.finishedAt&&Date.parse(session.startedAt)<=Date.parse(current.startedAt)&&session.exercises.some(exercise=>normalizeWorkoutExerciseName(exercise.name)===target)&&session.sets.some(set=>session.exercises[set.exerciseIndex]&&normalizeWorkoutExerciseName(session.exercises[set.exerciseIndex].name)===target&&set.kind!=='warmup')).slice().sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt));
  const latest=sessions[0];
  return latest?.sets.find(set=>latest.exercises[set.exerciseIndex]&&normalizeWorkoutExerciseName(latest.exercises[set.exerciseIndex].name)===target&&set.setIndex===setIndex&&set.kind!=='warmup');
}
