import { Award, Check, ChevronDown, Dumbbell, Footprints, HeartPulse, Layers, Sparkles, Zap } from 'lucide-react';
import type { TrainingPlan } from './workout-plan';
import { workoutGamification, xpPerLevel } from './workout-gamification';

export function WorkoutGamification({ plan }: { plan: TrainingPlan }) {
  const progress = workoutGamification(plan.sessions || [], plan.cardio || [], plan.profile.frequency);
  const pending = progress.badges.filter(badge => !badge.unlocked);
  const completed = progress.badges.filter(badge => badge.unlocked);
  const featured = ['treino', 'treinos', 'séries', 'min']
    .flatMap(unit => pending.find(badge => badge.unit === unit) ?? []);
  const additional = pending.filter(badge => !featured.includes(badge))
    .sort((a, b) => b.progress / b.target - a.progress / a.target);
  const visible = [...featured, ...additional].slice(0, 4);
  const challengeDone = progress.weeklyWorkouts >= progress.weeklyTarget;
  return <section className="wm-gamification" aria-label="Incentivos de treino">
    <header className="wm-game-heading"><span className="wm-game-icon"><Sparkles size={20}/></span><div><small>SUA JORNADA</small><h2>Um passo de cada vez</h2></div><span className="wm-level">Nível {progress.level}</span></header>
    <div className="wm-xp-line"><strong><Zap size={16}/> {progress.xp} XP</strong><span>{progress.levelXp}/{xpPerLevel} XP para o próximo nível</span></div>
    <progress max={100} value={progress.levelProgress} aria-label={`${progress.levelProgress}% do nível atual`}/>
    <div className={challengeDone ? "wm-week-challenge is-complete" : "wm-week-challenge"}><div className="wm-challenge-mark"><Footprints size={18}/></div><div className="wm-challenge-copy"><strong>Desafio desta semana</strong><span>{challengeDone ? 'Meta semanal alcançada! Seu ritmo está feito.' : `Complete ${progress.weeklyTarget} treinos no seu ritmo.`} · {progress.weeklyCardioMinutes.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} min de cardio registrados</span><progress max={progress.weeklyTarget} value={Math.min(progress.weeklyWorkouts, progress.weeklyTarget)} aria-label={`${Math.min(progress.weeklyWorkouts, progress.weeklyTarget)} de ${progress.weeklyTarget} treinos nesta semana`}/></div><b>{Math.min(progress.weeklyWorkouts, progress.weeklyTarget)}/{progress.weeklyTarget}</b></div>
    <p className="wm-game-note">Dias de descanso também fazem parte do plano. Seu progresso não zera por descansar.</p>
    {visible.length > 0 && <div className="wm-badge-list" aria-label="Conquistas em andamento">
      {visible.map(badge => {
        const { tone, Icon } = badge.unit === 'min' ? { tone: 'cardio', Icon: HeartPulse }
          : badge.unit === 'séries' ? { tone: 'sets', Icon: Layers }
          : badge.unit === 'treino' ? { tone: 'first', Icon: Award }
          : { tone: 'workouts', Icon: Dumbbell };
        return <article data-tone={tone} key={badge.id}>
          <div className="wm-badge-heading">
            <span className="wm-badge-icon"><Icon size={18} aria-hidden="true"/></span>
          </div>
          <strong>{badge.title}</strong>
          <small>{`${badge.progress.toLocaleString('pt-BR',{maximumFractionDigits:1})}/${badge.target.toLocaleString('pt-BR')} ${badge.unit}`}</small>
          <progress max={badge.target} value={badge.progress} aria-label={badge.title}/>
        </article>;
      })}
    </div>}
    {completed.length > 0 && <details className="wm-completed-badges">
      <summary><Award size={18} aria-hidden="true"/><span>Conquistas concluídas</span><b>{completed.length}</b><ChevronDown size={16} aria-hidden="true"/></summary>
      <ul>{completed.map(badge => <li key={badge.id}><Check size={16} aria-hidden="true"/>{badge.title}</li>)}</ul>
    </details>}
    <small className="wm-xp-explainer">Treinos parciais contam ao registrar pelo menos uma série de trabalho. Sessões vazias ou só com aquecimento não contam. XP também soma séries válidas e cardio.</small>
  </section>;
}
