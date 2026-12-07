import { ArrowUpRight, CalendarDays } from 'lucide-react';
import type { CSSProperties } from 'react';
import { NavLink } from 'react-router-dom';
import { eventTime } from '../features/calendar/google-calendar';
import { calendarDate } from '../features/calendar/google-calendar';
import type { AgendaEvent } from '../features/calendar/useAgendaEvents';
import type { GoogleCalendarState } from '../features/calendar/useGoogleCalendar';
import { weekDateKeys } from '../lib/week';
import { capitalizePtBr } from '../lib/pt-br-format';

export type WeekShiftMarker={date:string;label:string;color:string};
const prettyWeekday=(date:Date)=>capitalizePtBr(new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(date));

export function BrandMark() {
  return <svg viewBox="0 0 80 68" fill="none" aria-hidden="true" className="brand-mark"><path d="M9 10v28a15 15 0 0 0 30 0V10M41 23v23a15 15 0 0 0 30 0V23" stroke="currentColor" strokeWidth="8"/><circle cx="71" cy="9" r="5" className="brand-sun"/></svg>;
}

export function DayOverview({ demo, calendar, shifts=[], agendaEvents=[] }: { demo: boolean; calendar: GoogleCalendarState; shifts?:WeekShiftMarker[]; agendaEvents?:AgendaEvent[] }) {
  const dateValue = calendar.date;
  const date = new Date(`${dateValue}T12:00:00Z`);
  const weekDates=weekDateKeys(dateValue);
  const weekday = (date.getUTCDay() + 6) % 7;
  const weekStart = new Date(`${weekDates[0]}T12:00:00Z`);
  const next = calendar.events.find(event => event.allDay || Date.parse(event.end) > calendar.now);
  const demoNext = agendaEvents.filter(event => calendarDate(new Date(event.starts_at)) === dateValue && Date.parse(event.starts_at) >= calendar.now).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at))[0];
  const month = capitalizePtBr(new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(date));
  const weekShifts=shifts.filter(item=>weekDates.includes(item.date));
  const shiftLegend=Array.from(new Map(weekShifts.map(item=>[`${item.label}:${item.color}`,item])).values());
  const weekLabel = `${prettyWeekday(weekStart)} a ${prettyWeekday(new Date(`${weekDates[6]}T12:00:00Z`))}`;
  return <section className="day-overview" aria-label={demo ? `Sua semana demonstrativa: ${weekLabel}` : `Sua semana: ${weekLabel}`}>
    <div className="week-overview panel">
      <div className="week-overview-heading"><h2>Sua semana</h2><NavLink to="/agenda">Abrir agenda <ArrowUpRight size={15}/></NavLink></div>
      <p className="week-overview-subtitle">{month} · semana</p>
      <div className="week-heading"><span>{month} <b>{date.getUTCFullYear()}</b></span><NavLink to="/agenda" aria-label="Abrir calendário"><CalendarDays size={19}/></NavLink></div>
      <div className="week-days" aria-label={demo ? `Semana demonstrativa: ${weekLabel}` : `Semana atual: ${weekLabel}`}>{['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((label, index) => {
        const weekDate = new Date(weekStart); weekDate.setUTCDate(weekDate.getUTCDate() + index);
        const current = index === weekday;
        const dateKey=weekDate.toISOString().slice(0,10),dayShifts=weekShifts.filter(item=>item.date===dateKey);
        return <div key={index} className={current ? 'current-day' : ''} aria-current={current ? 'date' : undefined} aria-label={`${prettyWeekday(weekDate)}${dayShifts.length?` · Escala: ${dayShifts.map(item=>item.label).join(', ')}`:''}`} title={dayShifts.length?`${prettyWeekday(weekDate)} · ${dayShifts.map(item=>item.label).join(', ')}`:undefined}><span>{label}</span><time dateTime={dateKey}>{weekDate.getUTCDate()}</time><div className="week-day-markers" aria-hidden="true">{dayShifts.slice(0,2).map((item,markerIndex)=><small key={`${item.label}-${markerIndex}`} style={{'--week-shift-color':item.color} as CSSProperties}>{item.label.trim().slice(0,2).toLocaleUpperCase('pt-BR')}</small>)}{dayShifts.length>2&&<small className="week-day-more">+{dayShifts.length-2}</small>}</div></div>;
      })}</div>
      {shiftLegend.length>0&&<div className="today-week-shift-legend" aria-label="Escalas nesta semana"><strong>Escalas</strong>{shiftLegend.map((item,index)=><span key={`${item.label}-${item.color}-${index}`}><i style={{background:item.color}}/>{item.label}</span>)}</div>}
      <NavLink to="/agenda" className="today-next-event"><i/><div><small>{demo ? demoNext ? `A seguir · ${new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}).format(new Date(demoNext.starts_at))}` : 'Demonstração · sem compromissos salvos' : calendar.loading ? 'Consultando agenda…' : next ? `A seguir · ${eventTime(next)}` : calendar.connected ? 'Na sua agenda' : 'Sua agenda no Tuudo'}</small><h3>{demo ? demoNext?.title || 'Seu dia está livre' : next ? next.title : calendar.error ? 'Sua agenda precisa de atenção' : calendar.connected ? 'Seu dia tem espaço.' : 'Conecte seu calendário.'}</h3><span>{demo ? demoNext ? 'Compromisso salvo neste aparelho' : 'Entre para salvar sua agenda' : next ? next.calendarName : 'Ver agenda'}</span></div><ArrowUpRight size={19}/></NavLink>
    </div>
  </section>;
}
