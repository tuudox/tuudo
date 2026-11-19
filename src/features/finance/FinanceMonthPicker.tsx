import { CalendarDays } from 'lucide-react';

type FinanceMonthPickerProps = {
  month: string;
  onChange: (month: string) => void;
  className?: string;
};

export function FinanceMonthPicker({ month, onChange, className = '' }: FinanceMonthPickerProps) {
  const label = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })
    .format(new Date(`${month}-15T12:00:00`));

  return <label className={`finance-month-choice ${className}`.trim()} title="Escolher mês de referência">
    <span aria-live="polite">{label}</span>
    <CalendarDays size={16} aria-hidden="true" />
    <input type="month" value={month} aria-label="Escolher mês de referência" onChange={event => event.currentTarget.value && onChange(event.currentTarget.value)}/>
  </label>;
}
