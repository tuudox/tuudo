import { Award, Check, Dumbbell, Footprints, HeartPulse, Layers, Sparkles, Zap } from 'lucide-react';
import type { TrainingPlan } from './workout-plan';
import { workoutGamification, xpPerLevel } from './workout-gamification';

export function WorkoutGamification({ plan }: { plan: TrainingPlan }) {
  const progress = workoutGamification(plan.sessions || [], plan.cardio || [], plan.profile.frequency);
  const nextBadge = (ids: string[]) => {
    const milestones = ids.map(id => progress.badges.find(badge => badge.id === id)).filter((badge): badge is typeof progress.badges[number] => Boolean(badge));
    return milestones.find(badge => !badge.unlocked) || milestones.at(-1);
  };
  const featured = [
    { tone: 'first', Icon: Award, badge: progress.badges.find(badge => badge.id === 'first-workout') },
    { tone: 'workouts', Icon: Dumbbell, badge: nextBadge(['five-workouts', 'ten-workouts', 'twenty-five-workouts', 'fifty-workouts', 'hundred-workouts']) },
    { tone: 'sets', Icon: Layers, badge: nextBadge(['hundred-sets', 'two-hundred-fifty-sets', 'five-hundred-sets']) },
    { tone: 'cardio', Icon: HeartPulse, badge: nextBadge(['cardio-hour', 'five-cardio-hours', 'ten-cardio-hours']) },
  ];
  const challengeDone = progress.weeklyWorkouts >= progress.weeklyTarget;
  return <section className="wm-gamification" aria-label="Incentivos de treino">
    <header className="wm-game-heading"><span className="wm-game-icon"><Sparkles size={20}/></span><div><small>SUA JORNADA</small><h2>Um passo de cada vez</h2></div><span className="wm-level">Nível {progress.level}</span></header>
    <div className="wm-xp-line"><strong><Zap size={16}/> {progress.xp} XP</strong><span>{progress.levelXp}/{xpPerLevel} XP para o próximo nível</span></div>
    <progress max={100} value={progress.levelProgress} aria-label={`${progress.levelProgress}% do nível atual`}/>
    <div className={challengeDone ? "wm-week-challenge is-complete" : "wm-week-challenge"}><div className="wm-challenge-mark"><Footprints size={18}/></div><div className="wm-challenge-copy"><strong>Desafio desta semana</strong><span>{challengeDone ? 'Meta semanal alcançada! Seu ritmo está feito.' : `Complete ${progress.weeklyTarget} treinos no seu ritmo.`} · {progress.weeklyCardioMinutes.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} min de cardio registrados</span><progress max={progress.weeklyTarget} value={Math.min(progress.weeklyWorkouts, progress.weeklyTarget)} aria-label={`${Math.min(progress.weeklyWorkouts, progress.weeklyTarget)} de ${progress.weeklyTarget} treinos nesta semana`}/></div><b>{Math.min(progress.weeklyWorkouts, progress.weeklyTarget)}/{progress.weeklyTarget}</b></div>
    <p className="wm-game-note">Dias de descanso também fazem parte do plano. Seu progresso não zera por descansar.</p>
    <div className="wm-badge-list" aria-label="Conquistas">
      {featured.map(({ tone, Icon, badge }) => badge && (
        <article className={badge.unlocked ? 'unlocked' : undefined} data-tone={tone} key={badge.id}>
          <div className="wm-badge-heading">
            <span className="wm-badge-icon"><Icon size={18} aria-hidden="true"/></span>
            {badge.unlocked && <span className="wm-badge-check"><Check size={14} aria-hidden="true"/></span>}
          </div>
          <strong>{badge.title}</strong>
          <small>{badge.unlocked ? 'Conquistada' : `${badge.progress.toLocaleString('pt-BR',{maximumFractionDigits:1})}/${badge.target} ${badge.unit}`}</small>
          {!badge.unlocked && <progress max={badge.target} value={badge.progress} aria-label={badge.title}/>}
        </article>
      ))}
    </div>
    <small className="wm-xp-explainer">Treinos parciais contam ao registrar pelo menos uma série de trabalho. Sessões vazias ou só com aquecimento não contam. XP também soma séries válidas e cardio.</small>
  </section>;
}
