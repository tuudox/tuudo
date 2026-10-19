import type { ReactNode } from 'react';
import { ArrowUpRight, CalendarDays, Check, Dumbbell, Plus, Sparkles, Wallet } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { DayOverview } from './DayOverview';
import { CalendarPanel } from '../features/calendar/CalendarPanel';
import type { GoogleCalendarState } from '../features/calendar/useGoogleCalendar';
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
      <CalendarPanel calendar={calendar} demo={demo} onEnter={onEnter} />
      <section className="movement today-movement" aria-labelledby="today-movement-title"><div className="panel-heading"><h2 id="today-movement-title">Seu movimento</h2><Dumbbell size={22} /></div><div className="today-movement-body"><span className="today-movement-mark"><Dumbbell size={42} strokeWidth={1.4} /></span><div><h3>Encontre seu ritmo.</h3><p>Seu planejamento de treinos.</p></div></div><NavLink to="/treinos" className="today-movement-link">Abrir treinos <ArrowUpRight size={18} /></NavLink></section>
    </div>
    <NavLink className="today-assistant" to="/assistente"><span className="today-tile-icon"><Sparkles size={20} /></span><span>Um próximo passo, de cada vez.</span><b>Organizar minhas ideias</b><ArrowUpRight size={18} /></NavLink>
    <div className="today-data-note"><Check size={14}/><span>{demo ? 'Demonstração · tarefas de exemplo neste dispositivo' : 'Seu espaço pessoal · dados da sua conta'}</span><CalendarDays size={14}/><span>{calendar.connected ? 'Google Agenda conectado' : 'Agenda não conectada'}</span></div>
  </div>;
}
