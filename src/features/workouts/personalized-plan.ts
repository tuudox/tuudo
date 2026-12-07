import {exerciseLibrary} from './exercise-library';
import {createTrainingPlan,validateTrainingPlan,focusLabel,type TrainingProfile} from './workout-plan';
import {quickWorkout} from './workout-adaptation';

export function createPersonalizedPlan(profile:TrainingProfile){
  const plan=createTrainingPlan(profile);
  const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const excluded=new Set((profile.excludedExercises||[]).map(normalize));
  const gear=profile.equipment||[];
  for(const [dayIndex,day] of plan.days.entries()){
    const availableExercises:typeof day.exercises=[];
    for(const [index,exercise] of day.exercises.entries()){
      const setupGear=profile.setup==='bodyweight'?['Peso corporal']:profile.setup==='home_weights'?['Peso corporal','Halteres','Halter e banco','Halteres e banco','Elásticos','Kettlebell']:undefined;
      const candidates=exerciseLibrary.filter(item=>item.focus===exercise.focus&&!excluded.has(normalize(item.name))&&(!item.category||item.category==='strength')&&(profile.experience==='beginner'?(!item.level||item.level==='beginner'):profile.experience==='intermediate'?item.level!=='expert':true)&&(gear.length?gear.includes(item.equipment):!setupGear||setupGear.includes(item.equipment)));
      if(!candidates.length)continue;
      const illustrated=candidates.filter(item=>item.hasImages!==false);
      const available=illustrated.length?illustrated:candidates;
      availableExercises.push({...exercise,name:available[(dayIndex+index)%available.length].name});
    }
    if(!availableExercises.length)throw new Error(`Nenhum exercício de ${focusLabel(day.focus[0]||'core')} combina com os equipamentos e exclusões. Ajuste as preferências antes de gerar.`);
    day.exercises=availableExercises;
    if(profile.minutes)plan.days[dayIndex]=quickWorkout(day,profile.minutes);
  }
  return validateTrainingPlan(plan);
}
