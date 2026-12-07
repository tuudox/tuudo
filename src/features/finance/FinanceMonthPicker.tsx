import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, X } from 'lucide-react';
import { capitalizePtBr } from '../../lib/pt-br-format';

type FinanceMonthPickerProps = {
  month: string;
  onChange: (month: string) => void;
  className?: string;
};

const monthNames = Array.from({ length: 12 }, (_, index) =>
  new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(2026, index, 15))
);

export function FinanceMonthPicker({ month, onChange, className = '' }: FinanceMonthPickerProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const [yearText, monthNumberText] = month.split('-');
  const year = Number(yearText);
  const monthIndex = Number(monthNumberText) - 1;
  const years = useMemo(() => Array.from({ length: 121 }, (_, index) => year - 60 + index), [year]);
  const label = capitalizePtBr(new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
    .format(new Date(`${month}-15T12:00:00`)));

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  function chooseMonth(index: number) {
    onChange(`${yearText}-${String(index + 1).padStart(2, '0')}`);
    setOpen(false);
    trigger.current?.focus();
  }

  return <>
    <button ref={trigger} type="button" className={`finance-month-choice ${className}`.trim()} title="Escolher mês de referência" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
      <span aria-live="polite">{label}</span>
      <CalendarDays size={16} aria-hidden="true" />
    </button>
    {open && <div className="finance-month-picker-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section className="finance-month-picker-dialog" role="dialog" aria-modal="true" aria-labelledby="finance-month-picker-title">
        <header><div><span className="eyebrow">PERÍODO</span><h2 id="finance-month-picker-title">Escolha o mês</h2></div><button type="button" className="capture" aria-label="Fechar seletor de mês" onClick={() => { setOpen(false); trigger.current?.focus(); }}><X size={18}/></button></header>
        <label className="finance-month-picker-year">Ano<select aria-label="Ano de referência" value={year} onChange={event => onChange(`${event.target.value}-${monthNumberText}`)}>{years.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
        <div className="finance-month-picker-grid" role="group" aria-label={`Meses de ${year}`}>
          {monthNames.map((name, index) => <button key={name} type="button" aria-pressed={index === monthIndex} className={index === monthIndex ? 'selected' : ''} onClick={() => chooseMonth(index)}>{name}</button>)}
        </div>
      </section>
    </div>}
  </>;
}
