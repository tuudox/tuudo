import { useWorkoutClock } from './use-workout-clock';
import type {TrainingPlan} from './workout-plan';
import {targetProgress} from './workout-targets';
import {workoutDate} from './workout-analysis';
import {workoutGamification} from './workout-gamification';
import {Award, Check} from 'lucide-react';

export function WorkoutAchievements({plan}:{plan:TrainingPlan}){
  const now=useWorkoutClock();
  const sessions=plan.sessions||[];
  const cardio=plan.cardio||[];
  const today=workoutDate(now);
  const {badges}=workoutGamification(sessions,cardio,plan.profile.frequency,new Date(now));
  const goals=(plan.targets||[]).filter(goal=>targetProgress(goal,sessions,today,cardio,plan.measures||[]).status==='Alcançada');
  const periodGoals=goals.filter(goal=>!goal.weekly).length;
  const milestones=[
    ...badges,
    {id:'first-goal',title:'Primeira meta alcançada',progress:Math.min(goals.length,1),target:1,unit:'meta',unlocked:goals.length>=1},
    ...[3,5].map(target=>({id:`goals-${target}`,title:`${target} metas de período alcançadas`,progress:Math.min(periodGoals,target),target,unit:'metas',unlocked:periodGoals>=target})),
  ];
  const number=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
  return <section className="panel workout-targets" aria-labelledby="workout-achievements-title">
    <h3 id="workout-achievements-title">Suas conquistas</h3>
    <p>Seu histórico conta para estes marcos. Dias de descanso fazem parte do plano.</p>
    <ul className="workout-achievements">{milestones.map(item=><li key={item.id} className={item.unlocked?'unlocked':undefined}>
      <span className="workout-achievement-icon">{item.unlocked?<Check size={17} aria-hidden="true"/>:<Award size={17} aria-hidden="true"/>}</span>
      <strong>{item.title}</strong>
      <small>{item.unlocked?'Conquistada':`${number.format(item.progress)}/${number.format(item.target)} ${item.unit}`}</small>
      {!item.unlocked&&<progress max={item.target} value={item.progress} aria-label={item.title}/>}
    </li>)}</ul>
  </section>;
}
