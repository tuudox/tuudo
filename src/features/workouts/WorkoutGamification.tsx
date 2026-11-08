import { Award, Check, Footprints, Sparkles, Zap } from 'lucide-react';
import type { TrainingPlan } from './workout-plan';
import { workoutGamification, xpPerLevel } from './workout-gamification';

export function WorkoutGamification({ plan }: { plan: TrainingPlan }) {
  const progress = workoutGamification(plan.sessions || [], plan.cardio || [], plan.profile.frequency);
  const nextBadge = (ids: string[]) => {
    const milestones = ids.map(id => progress.badges.find(badge => badge.id === id)).filter((badge): badge is typeof progress.badges[number] => Boolean(badge));
    return milestones.find(badge => !badge.unlocked) || milestones.at(-1);
  };
  const featured = [
    progress.badges.find(badge => badge.id === 'first-workout'),
    nextBadge(['five-workouts', 'ten-workouts', 'twenty-five-workouts', 'fifty-workouts', 'hundred-workouts']),
    nextBadge(['hundred-sets', 'two-hundred-fifty-sets', 'five-hundred-sets']),
    nextBadge(['cardio-hour', 'five-cardio-hours', 'ten-cardio-hours']),
  ].filter((badge): badge is NonNullable<typeof badge> => Boolean(badge));
  const challengeDone = progress.weeklyWorkouts >= progress.weeklyTarget;
  return <section className="wm-gamification" aria-label="Incentivos de treino">
    <header className="wm-game-heading"><span className="wm-game-icon"><Sparkles size={20}/></span><div><small>SUA JORNADA</small><h2>Um passo de cada vez</h2></div><span className="wm-level">Nível {progress.level}</span></header>
    <div className="wm-xp-line"><strong><Zap size={16}/> {progress.xp} XP</strong><span>{progress.levelXp}/{xpPerLevel} XP para o próximo nível</span></div>
    <progress max={100} value={progress.levelProgress} aria-label={`${progress.levelProgress}% do nível atual`}/>
    <div className="wm-week-challenge"><div className="wm-challenge-mark"><Footprints size={18}/></div><div className="wm-challenge-copy"><strong>Desafio desta semana</strong><span>{challengeDone ? 'Meta semanal alcançada! Seu ritmo está feito.' : `Complete ${progress.weeklyTarget} treinos no seu ritmo.`} · {progress.weeklyCardioMinutes.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} min de cardio registrados</span><progress max={progress.weeklyTarget} value={Math.min(progress.weeklyWorkouts, progress.weeklyTarget)} aria-label={`${Math.min(progress.weeklyWorkouts, progress.weeklyTarget)} de ${progress.weeklyTarget} treinos nesta semana`}/></div><b>{Math.min(progress.weeklyWorkouts, progress.weeklyTarget)}/{progress.weeklyTarget}</b></div>
    <p className="wm-game-note">Dias de descanso também fazem parte do plano. Seu progresso não zera por descansar.</p>
    <div className="wm-badge-list" aria-label="Conquistas">
      {featured.map(badge => <article className={badge.unlocked ? 'unlocked' : ''} key={badge.id}><span className="wm-badge-icon"><Award size={17}/></span><div><strong>{badge.title}</strong><small>{badge.unlocked ? 'Conquistada' : `${badge.progress}/${badge.target} ${badge.unit}`}</small></div>{badge.unlocked && <Check size={15} aria-label="Conquista liberada"/>}</article>)}
    </div>
    <small className="wm-xp-explainer">Treinos parciais contam ao registrar pelo menos uma série de trabalho. Sessões vazias ou só com aquecimento não contam. XP também soma séries válidas e cardio.</small>
  </section>;
}
