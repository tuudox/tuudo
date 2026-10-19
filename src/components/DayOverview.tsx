import { ArrowRight, ArrowUpRight, CalendarDays, Sun } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { eventTime } from '../features/calendar/google-calendar';
import type { GoogleCalendarState } from '../features/calendar/useGoogleCalendar';

export function BrandMark() {
  return <svg viewBox="0 0 80 68" fill="none" aria-hidden="true" className="brand-mark"><path d="M9 10v28a15 15 0 0 0 30 0V10M41 23v23a15 15 0 0 0 30 0V23" stroke="currentColor" strokeWidth="8"/><circle cx="71" cy="9" r="5" className="brand-sun"/></svg>;
}

export function DayOverview({ pending, completed, total, available, demo, calendar }: { pending: number; completed: number; total: number; available: boolean; demo: boolean; calendar: GoogleCalendarState }) {
  const dateValue = demo ? '2026-10-17' : calendar.date;
  const date = new Date(`${dateValue}T12:00:00Z`);
  const weekday = (date.getUTCDay() + 6) % 7;
  const weekStart = new Date(date);
  weekStart.setUTCDate(date.getUTCDate() - weekday);
  const next = calendar.events.find(event => event.allDay || Date.parse(event.end) > calendar.now);
  const progress = total ? Math.round(completed / total * 100) : 0;
  const month = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(date);
  return <section className="day-overview" aria-label={demo ? 'Visão do dia demonstrativo' : 'Visão do seu dia'}>
    <div className="today-rhythm">
      <div className="today-rhythm-copy"><span className="today-rhythm-label"><Sun size={15}/> Seu ritmo de hoje</span><h2>O essencial.<br/>E espaço para você.</h2><div className="today-rhythm-stats"><span><strong>{available ? completed : '—'}<small> / {available ? total : '—'}</small></strong>tarefas concluídas</span><span><strong>{available ? pending : '—'}</strong>{pending === 1 ? 'tarefa pendente' : 'tarefas pendentes'}</span></div><a href="#today-tasks">Organizar meu dia <ArrowRight size={17}/></a></div>
      <div className="today-progress-ring" role="img" aria-label={available ? `${completed} de ${total} tarefas concluídas, ${progress}%` : 'Progresso das tarefas indisponível'}><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="51" className="today-ring-track"/><circle cx="60" cy="60" r="51" className="today-ring-value" strokeDasharray={`${available ? progress * 3.204 : 0} 320.4`} transform="rotate(-90 60 60)"/></svg><div><Sun size={24}/><strong>{available ? progress : '—'}{available && <small>%</small>}</strong><span>das tarefas</span></div></div>
    </div>
    <div className="week-overview">
      <div className="week-heading"><span>{month} <b>{date.getUTCFullYear()}</b></span><NavLink to="/agenda" aria-label="Abrir agenda"><CalendarDays size={19}/></NavLink></div>
      <div className="week-days" aria-label={demo ? 'Semana demonstrativa de 12 a 18 de outubro' : 'Semana atual'}>{['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((label, index) => {
        const weekDate = new Date(weekStart); weekDate.setUTCDate(weekDate.getUTCDate() + index);
        const current = index === weekday;
        return <div key={index} className={current ? 'current-day' : ''} aria-current={current ? 'date' : undefined}><span>{label}</span><time dateTime={weekDate.toISOString().slice(0, 10)}>{weekDate.getUTCDate()}</time><i/></div>;
      })}</div>
      <NavLink to="/agenda" className="today-next-event"><i/><div><small>{demo ? 'Exemplo de compromisso · 14:00' : calendar.loading ? 'Consultando agenda…' : next ? `A seguir · ${eventTime(next)}` : calendar.connected ? 'Na sua agenda' : 'Sua agenda no Tuudo'}</small><h3>{demo ? 'Revisão do projeto' : next ? next.title : calendar.error ? 'Sua agenda precisa de atenção' : calendar.connected ? 'Seu dia tem espaço.' : 'Conecte seu calendário.'}</h3><span>{demo ? 'Demonstração · 1 hora' : next ? next.calendarName : 'Ver agenda'}</span></div><ArrowUpRight size={19}/></NavLink>
    </div>
  </section>;
}
