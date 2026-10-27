import type { ReactNode } from 'react';
import { ArrowUpRight, CalendarDays, Check, ChevronRight, Dumbbell, Plus, Sparkles, Wallet } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { DayOverview } from './DayOverview';
import { CalendarPanel } from '../features/calendar/CalendarPanel';
import type { GoogleCalendarState } from '../features/calendar/useGoogleCalendar';
import { useAgendaEvents } from '../features/calendar/useAgendaEvents';
import { useAuth } from '../features/auth/auth-state';
import { useTrainingPlan } from '../features/workouts/use-training-plan';
import { completedWorkoutSessions, workoutGamification } from '../features/workouts/workout-gamification';
import { focusLabel } from '../features/workouts/workout-plan';
import { nextRecoveryReadyWorkout } from '../features/workouts/workout-recovery';
import { money } from '../features/finance/finance-data';
import type { Task } from '../features/tasks/useTasks';

type Props = {
  tasks: Task[]; loading: boolean; error: string; taskList: ReactNode;
  calendar: GoogleCalendarState; demo: boolean;
  financeBalance: number | null; financeBalanceLoading: boolean;
  onCapture: () => void; onEnter: () => void;
};

export function TodayDashboard({ tasks, loading, error, taskList, calendar, demo, financeBalance, financeBalanceLoading, onCapture, onEnter }: Props) {
  const completed = tasks.filter(task => task.done).length;
  const available = !loading && !error;
  const auth = useAuth();
  const agenda = useAgendaEvents(auth.session?.user.id);
  const { plan } = useTrainingPlan(auth.session?.user.id);
  const now = new Date(calendar.now);
  const sessions = plan?.sessions || [];
  const activeSession = sessions.find(session => !session.finishedAt);
  const recoveryRecommendation = plan ? nextRecoveryReadyWorkout(plan.days, sessions, now) : undefined;
  const nextWorkout = recoveryRecommendation?.day;
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const cardioToday = (plan?.cardio || []).filter(entry => entry.date === todayKey);
  const cardioTodayMinutes = cardioToday.reduce((total, entry) => total + entry.minutes, 0);
  const cardioTodayModes = [...new Set(cardioToday.map(entry => entry.mode))].join(' · ');
  const doneThisWeek = plan ? workoutGamification(sessions, plan.cardio || [], plan.profile.frequency, now) : null;
  const completedToday = completedWorkoutSessions(sessions).some(session => {
    const date = new Date(session.startedAt);
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
  });
  return <div className="today-screen">
    <DayOverview pending={tasks.length - completed} completed={completed} total={tasks.length} available={available} demo={demo} calendar={calendar} />
    <div className="today-grid">
      <section className="panel today-finance" aria-labelledby="today-money-title">
        <div className="panel-heading"><h2 id="today-money-title">Seu dinheiro</h2><NavLink to="/financas">Ver finanças <ArrowUpRight size={16} /></NavLink></div>
        <div className="today-balance-body"><span className="today-tile-icon"><Wallet size={24} /></span><p>Saldo cadastrado em reais</p>{financeBalanceLoading ? <p className="amount-unavailable" role="status">Consultando suas finanças…</p> : financeBalance === null ? <div className="today-empty-balance"><h3>Suas contas, em um lugar.</h3><p>Nenhum saldo registrado em Finanças.</p></div> : <strong className="amount">{money(financeBalance)}</strong>}</div>
        <details className="today-balance-note"><summary>Sobre este saldo</summary><p>Soma dos saldos cadastrados nas contas em reais. Consulte Finanças para distinguir contas do dia a dia e caixa de investimentos. Pode diferir do saldo atualizado pela instituição.</p></details>
      </section>
      <section className="panel today-tasks" id="today-tasks" tabIndex={-1} aria-labelledby="today-tasks-title">
        <div className="panel-heading"><h2 id="today-tasks-title">Foco de hoje</h2><span className="today-count" aria-label={`${completed} de ${tasks.length} tarefas concluídas`}>{available ? `${completed}/${tasks.length}` : '—'}</span></div>{taskList}
        <button className="today-add-task" onClick={onCapture} disabled={loading || Boolean(error)}><Plus size={16} /> Adicionar tarefa</button>
      </section>
      <CalendarPanel calendar={calendar} demo={demo} agendaEvents={agenda.events} agendaLoading={agenda.loading} onEnter={onEnter} />
      <section className="panel today-movement" aria-labelledby="today-movement-title">
        <div className="panel-heading"><h2 id="today-movement-title">Seu movimento</h2><Dumbbell size={21} /></div>
        <div className="today-movement-content">
          <div className="today-movement-plan">
            <span className="today-tile-icon"><Dumbbell size={23} /></span>
            <div>
              <span className="today-movement-status">{activeSession ? 'Treino em andamento' : nextWorkout ? 'Próximo treino recomendado' : completedToday ? 'Treino concluído hoje' : cardioTodayMinutes ? 'Cardio registrado hoje' : 'Movimento da semana'}</span>
              <h3>{activeSession?.title || nextWorkout?.title || (completedToday ? 'Bom trabalho. Treino concluído!' : cardioTodayMinutes ? `${cardioTodayMinutes} min de cardio` : plan ? 'Hoje também pode ser dia de descanso.' : 'Comece no seu ritmo.')}</h3>
              <p>{activeSession ? 'Você pode continuar de onde parou.' : nextWorkout ? `${nextWorkout.exercises.length} exercícios · ${nextWorkout.focus.map(focusLabel).join(' · ')}${completedToday ? ' · Você já concluiu um treino hoje; esta é a próxima recomendação.' : ''}${recoveryRecommendation?.deferredBy?.length ? ` · Mais descanso recomendado: ${recoveryRecommendation.deferredBy.map(item => `${focusLabel(item.focus)} (${item.remainingHours}h)`).join(' · ')}.` : ''}` : completedToday ? 'Você concluiu uma atividade e avançou na sua meta semanal.' : cardioTodayMinutes ? cardioTodayModes : plan ? 'Confira seu progresso e escolha quando voltar a treinar.' : 'Crie sua ficha ou registre um cardio na área de Treinos.'}</p>
            </div>
          </div>
          {doneThisWeek && <div className="today-movement-progress">
            <div className="today-movement-progress-label"><strong>{doneThisWeek.weeklyWorkouts} de {doneThisWeek.weeklyTarget} treinos nesta semana</strong><span>Nível {doneThisWeek.level} · {doneThisWeek.xp} XP{doneThisWeek.weeklyCardioMinutes ? ` · ${doneThisWeek.weeklyCardioMinutes} min de cardio` : ''}</span></div>
            <progress max={doneThisWeek.weeklyTarget} value={Math.min(doneThisWeek.weeklyWorkouts, doneThisWeek.weeklyTarget)} aria-label={`${Math.min(doneThisWeek.weeklyWorkouts, doneThisWeek.weeklyTarget)} de ${doneThisWeek.weeklyTarget} treinos nesta semana`} />
            <p>{doneThisWeek.weeklyWorkouts >= doneThisWeek.weeklyTarget ? 'Meta semanal alcançada. Continue no seu ritmo!' : `Falta${doneThisWeek.weeklyTarget - doneThisWeek.weeklyWorkouts === 1 ? '' : 'm'} ${doneThisWeek.weeklyTarget - doneThisWeek.weeklyWorkouts} treino${doneThisWeek.weeklyTarget - doneThisWeek.weeklyWorkouts === 1 ? '' : 's'} para alcançar sua meta.`}</p>
          </div>}
        </div>
        <NavLink to="/treinos" className="today-movement-link">{activeSession ? 'Retomar treino' : nextWorkout ? 'Ver próximo treino' : 'Abrir Treinos'} <ChevronRight size={18} /></NavLink>
      </section>
    </div>
    <NavLink className="today-assistant" to="/assistente"><span className="today-tile-icon"><Sparkles size={20} /></span><span>Um próximo passo, de cada vez.</span><b>Organizar minhas ideias</b><ArrowUpRight size={18} /></NavLink>
    <div className="today-data-note"><Check size={14}/><span>{demo ? 'Demonstração · tarefas de exemplo neste dispositivo' : 'Seu espaço pessoal · dados da sua conta'}</span><CalendarDays size={14}/><span>{calendar.connected ? 'Google Agenda conectado' : 'Agenda não conectada'}</span></div>
  </div>;
}
