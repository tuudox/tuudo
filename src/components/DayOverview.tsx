import { ArrowUpRight } from "lucide-react";
import { NavLink } from "react-router-dom";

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

export function DayOverview({ pending }: { pending: number }) {
  return (
    <section className="day-overview" aria-label="Visão do dia demonstrativo">
      <NavLink to="/agenda" className="next-event">
        <div className="next-event-heading">
          <span>
            <i /> Na sua agenda
          </span>
          <ArrowUpRight size={21} />
        </div>
        <div className="next-event-body">
          <time>
            14<span>:00</span>
          </time>
          <div>
            <h2>Revisão do projeto</h2>
            <p>Ideias para a próxima etapa · 1 h</p>
          </div>
        </div>
        <div className="next-event-footer">
          <span>Um compromisso de cada vez.</span>
          <span>Ver agenda →</span>
        </div>
      </NavLink>
      <div className="week-overview">
        <div className="week-heading">
          <span>
            Outubro <b>2026</b>
          </span>
          <span>Semana 42</span>
        </div>
        <div
          className="week-days"
          aria-label="Semana demonstrativa de 12 a 18 de outubro"
        >
          {["S", "T", "Q", "Q", "S", "S", "D"].map((day, index) => (
            <div
              key={index}
              className={index === 5 ? "current-day" : ""}
              aria-current={index === 5 ? "date" : undefined}
            >
              <span>{day}</span>
              <time dateTime={`2026-10-${12 + index}`}>{12 + index}</time>
              <i />
            </div>
          ))}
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
