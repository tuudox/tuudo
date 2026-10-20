import type {PlannedWorkoutDay,TrainingPlan} from './workout-plan';

export const estimatedDaySeconds=(day:PlannedWorkoutDay)=>day.exercises.reduce((sum,exercise)=>sum+exercise.sets*(45+exercise.restSeconds),0);
export function quickWorkout(day:PlannedWorkoutDay,minutes:number):PlannedWorkoutDay{
  if(!Number.isInteger(minutes)||minutes<10||minutes>120)throw new Error('Escolha de 10 a 120 minutos.');
  const budget=minutes*60;
  const exercises:PlannedWorkoutDay['exercises']=[];
  let used=0;
  for(const exercise of day.exercises){const cost=45+exercise.restSeconds;if(used+cost>budget)continue;exercises.push({...exercise,sets:1});used+=cost;}
  for(let round=1;round<8;round++)for(const exercise of exercises){const planned=day.exercises.find(item=>item.name===exercise.name&&item.focus===exercise.focus)!;const cost=45+exercise.restSeconds;if(exercise.sets<planned.sets&&used+cost<=budget){exercise.sets++;used+=cost;}}
  return {...day,title:`${day.title} · rápido`,exercises,focus:[...new Set(exercises.map(exercise=>exercise.focus))]};
}

export function progressionCandidates(plan:TrainingPlan){
  const sessions=(plan.sessions||[]).filter(session=>session.finishedAt).slice().sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt));
  const names=[...new Set(plan.days.flatMap(day=>day.exercises.map(exercise=>exercise.name)))];
  return names.filter(name=>{
    const relevant=sessions.filter(session=>session.exercises.some(exercise=>exercise.name===name)&&session.sets.some(set=>session.exercises[set.exerciseIndex]?.name===name&&set.kind!=='warmup')).slice(0,2);
    return relevant.length===2&&relevant.every(session=>{
      if((session.soreness??0)>0||(session.fatigue??0)>=8)return false;
      const index=session.exercises.findIndex(exercise=>exercise.name===name);const exercise=session.exercises[index];
      if(/\bs\b|segundo|min/i.test(exercise.reps))return false;
      const match=exercise.reps.match(/^\s*(\d+)(?:\s*[–—-]\s*(\d+))?\s*$/);if(!match)return false;
      const upper=Number(match[2]||match[1]);
      const sets=session.sets.filter(set=>set.exerciseIndex===index&&set.kind!=='warmup');
      return sets.length>=exercise.sets&&sets.every(set=>set.unit==='reps'&&set.value>=upper&&(set.effort===undefined||set.effort<=8)&&(set.rir===undefined||set.rir>=2));
    });
  });
}
