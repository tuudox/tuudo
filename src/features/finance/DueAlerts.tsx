import { ArrowRight, CalendarClock, CreditCard, ReceiptText } from 'lucide-react';
import { money } from './finance-data';
import { dueStatus, type DueAlert } from './due-alerts';

export function DueAlerts({ alerts, onOpen }: { alerts: DueAlert[]; onOpen: (alert: DueAlert) => void }) {
  const formatter = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
  return <section className="due-alerts panel" aria-label="Contas e faturas a vencer">
    <div className="due-alerts-heading">
      <div className="due-alerts-title"><span className="due-alerts-icon"><CalendarClock size={20}/></span><div><h2>Contas e faturas a vencer</h2><p>Vencimentos atrasados e dos próximos 14 dias</p></div></div>
      <span className="due-alerts-count" aria-label={`${alerts.length} vencimentos`}>{alerts.length}</span>
    </div>
    {alerts.length ? <>
      <ul className="due-alerts-list">{alerts.slice(0, 6).map(alert => {
        const overdue = alert.daysUntilDue < 0;
        const dueToday = alert.daysUntilDue === 0;
        return <li key={alert.id} className={overdue ? 'overdue' : dueToday ? 'due-today' : ''}>
          <span className="due-alerts-kind" aria-hidden="true">{alert.kind === 'card' ? <CreditCard size={18}/> : <ReceiptText size={18}/>}</span>
          <span className="due-alerts-description"><strong>{alert.title}</strong><small>{alert.detail}</small></span>
          <span className="due-alerts-date"><strong>{dueStatus(alert.daysUntilDue)}</strong><small>{formatter.format(new Date(`${alert.dueDate}T12:00:00`))}</small></span>
          <strong className="due-alerts-amount">{money(alert.cents, alert.currency)}</strong>
          <button type="button" className="due-alerts-open" aria-label={`Abrir ${alert.title}`} onClick={() => onOpen(alert)}><ArrowRight size={17}/></button>
        </li>;
      })}</ul>
      {alerts.length > 6 && <p className="due-alerts-more">Mostrando os 6 vencimentos mais próximos de {alerts.length} em aberto.</p>}
    </> : <p className="due-alerts-clear">Tudo em dia: nenhuma conta ou fatura vence nos próximos 14 dias.</p>}
  </section>;
}
