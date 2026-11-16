import { workoutFocusAreas } from './workout-plan';
import type { WorkoutSession } from './workout-session';
import {secondaryExerciseRegions} from './exercise-library';
import {completedSetUnit} from './workout-units';

export const workoutDate = (value:string|number) => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));
export function recentWorkoutRange(days:number, now=Date.now()) {
  const end=workoutDate(now);
  const start=new Date(`${end}T12:00:00Z`);start.setUTCDate(start.getUTCDate()-(days-1));
  return {start:start.toISOString().slice(0,10),end};
}

export function analyzeWorkouts(sessions:WorkoutSession[], start:string, end:string, includeSecondary=false) {
  const regions=workoutFocusAreas.map(area=>({...area,sets:0,workouts:0,volumeKg:0}));
  const exercises=new Map<string,{name:string;sets:number;reps:number;seconds:number;volumeKg:number;maxLoadKg:number}>();
  let workouts=0,workSets=0,warmupSets=0,reps=0,seconds=0,volumeKg=0,effortSum=0,effortCount=0;
  for(const session of sessions){
    if(!session.finishedAt)continue;
    let included=false;
    const trained=new Set<string>();
    for(const set of session.sets){
      const date=workoutDate(set.completedAt);
      if(date<start||date>end)continue;
      included=true;
      if(set.kind==='warmup'){warmupSets++;continue;}
      const exercise=session.exercises[set.exerciseIndex];
      if(!exercise)continue;
      workSets++;
      const unit=completedSetUnit(exercise.reps);
      const volume=unit==='reps'?set.value*set.loadKg:0;
      if(unit==='reps')reps+=set.value;else seconds+=set.value;
      volumeKg+=volume;
      if(set.effort!==undefined){effortSum+=set.effort;effortCount++;}
      const region=regions.find(area=>area.value===exercise.focus)!;
      region.sets++;region.volumeKg+=volume;trained.add(exercise.focus);
      if(includeSecondary)for(const secondary of secondaryExerciseRegions(exercise.name)){if(secondary===exercise.focus)continue;const area=regions.find(item=>item.value===secondary)!;area.sets++;trained.add(secondary);}
      const item=exercises.get(exercise.name)||{name:exercise.name,sets:0,reps:0,seconds:0,volumeKg:0,maxLoadKg:0};
      item.sets++;item.volumeKg+=volume;item.maxLoadKg=Math.max(item.maxLoadKg,set.loadKg);
      if(unit==='reps')item.reps+=set.value;else item.seconds+=set.value;
      exercises.set(exercise.name,item);
    }
    if(included)workouts++;
    for(const region of regions)if(trained.has(region.value))region.workouts++;
  }
  return {workouts,workSets,warmupSets,reps,seconds,volumeKg,averageEffort:effortCount?effortSum/effortCount:null,regions,exercises:[...exercises.values()].sort((a,b)=>b.sets-a.sets||a.name.localeCompare(b.name,'pt-BR'))};
}
