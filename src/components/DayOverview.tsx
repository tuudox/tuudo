import { ArrowUpRight } from "lucide-react";
import { NavLink } from "react-router-dom";
import {eventTime} from '../features/calendar/google-calendar';
import type {GoogleCalendarState} from '../features/calendar/useGoogleCalendar';

export function BrandMark() {
  return (
    <svg
      viewBox="0 0 80 68"
      fill="none"
      aria-hidden="true"
      className="brand-mark"
    >
      <path
        d="M9 10v28a15 15 0 0 0 30 0V10M41 23v23a15 15 0 0 0 30 0V23"
        stroke="currentColor"
        strokeWidth="8"
      />
      <circle cx="71" cy="9" r="5" className="brand-sun" />
    </svg>
  );
}

export function DayOverview({ pending,demo=true,calendar }: { pending: number;demo?:boolean;calendar?:GoogleCalendarState }) {
  const date=new Date(`${calendar?.date||'2026-10-17'}T12:00:00Z`);
  const weekday=(date.getUTCDay()+6)%7;
  const weekStart=new Date(date);weekStart.setUTCDate(date.getUTCDate()-weekday);
  const next=calendar?.events.find(e=>e.allDay||Date.parse(e.end)>(calendar?.now||0));
  const nextTime=next?eventTime(next):'';
  return (
    <section className="day-overview" aria-label={demo?'Visão do dia demonstrativo':'Visão do seu dia'}>
      <NavLink to="/agenda" className="next-event">
        <div className="next-event-heading">
          <span>
            <i /> Na sua agenda
          </span>
          <ArrowUpRight size={21} />
        </div>
        {demo?<div className="next-event-body">
          <time>
            14<span>:00</span>
          </time>
          <div>
            <h2>Revisão do projeto</h2>
            <p>Ideias para a próxima etapa · 1 h</p>
          </div>
        </div>:<div className="next-event-body">{next?<><time dateTime={next.start}>{nextTime}</time><div><h2>{next.title}</h2><p>{next.calendarName}</p></div></>:<div><h2 className="next-event-empty">{calendar?.loading?'Consultando sua agenda…':calendar?.connected?(calendar.error?'Sua agenda precisa de atenção':'Seu dia, com espaço livre'):'Sua agenda, junto de você'}</h2><p>{calendar?.connected?'Consulte os compromissos de hoje.':'Conecte o Google para ver seus próximos compromissos.'}</p></div>}</div>}
        <div className="next-event-footer">
          <span>Um compromisso de cada vez.</span>
          <span>Ver agenda →</span>
        </div>
      </NavLink>
      <div className="week-overview">
        <div className="week-heading">
          <span>
            {demo?<>Outubro <b>2026</b></>:new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(date)}
          </span>
          <span>{demo?'Semana 42':'Sua semana'}</span>
        </div>
        <div
          className="week-days"
          aria-label={demo?'Semana demonstrativa de 12 a 18 de outubro':'Semana atual'}
        >
          {["S", "T", "Q", "Q", "S", "S", "D"].map((day, index) => {
            const weekDate=new Date(weekStart);weekDate.setUTCDate(weekStart.getUTCDate()+index);
            const current=demo?index===5:index===weekday;
            return (
            <div
              key={index}
              className={current ? "current-day" : ""}
              aria-current={current ? "date" : undefined}
            >
              <span>{day}</span>
              <time dateTime={demo?`2026-10-${12 + index}`:weekDate.toISOString().slice(0,10)}>{demo?12+index:weekDate.getUTCDate()}</time>
              <i />
            </div>
          );})}
        </div>
        <p>
          <b>{pending} pequenas ações</b> para abrir espaço no dia.
          <NavLink to="/assistente" aria-label="Abrir assistente">
            <ArrowUpRight size={19} />
          </NavLink>
        </p>
      </div>
    </section>
  );
}
