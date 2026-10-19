import { useWorkoutClock } from './use-workout-clock';
import type {TrainingPlan} from './workout-plan';
import {targetProgress} from './workout-targets';
import {workoutDate} from './workout-analysis';

export function WorkoutAchievements({plan}:{plan:TrainingPlan}){
  const now=useWorkoutClock();
  const completed=(plan.sessions||[]).filter(session=>session.finishedAt&&session.sets.some(set=>set.kind!=='warmup')).length;
  const cardio=(plan.cardio||[]).reduce((sum,item)=>sum+item.minutes,0);
  const goals=(plan.targets||[]).filter(goal=>targetProgress(goal,plan.sessions||[],workoutDate(now),plan.cardio||[],plan.measures||[]).status==='Alcançada').length;
  const milestones=[{title:'Primeiro treino registrado',done:completed>=1},{title:'10 treinos no seu ritmo',done:completed>=10},{title:'50 treinos registrados',done:completed>=50},{title:'Primeiros 60 minutos de cardio',done:cardio>=60},{title:'Primeira meta alcançada',done:goals>=1}];
  return <section className="panel workout-targets"><h3>Suas conquistas</h3><p>Marcos pessoais, sem penalidade por descansar ou interromper uma sequência.</p><ul className="workout-achievements">{milestones.map(item=><li key={item.title}><span aria-hidden="true">{item.done?'✓':'○'}</span> {item.title} — {item.done?'Conquistada':'Em construção'}</li>)}</ul></section>;
}
