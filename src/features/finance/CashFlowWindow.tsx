import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CreditCard } from 'lucide-react';
import { money, type FinanceData } from './finance-data';
import { buildDueAlerts } from './due-alerts';
import './finance.css';

type FlowItem = { id: string; title: string; detail: string; cents: number; kind: 'income' | 'expense' | 'card' };
const dateFromKey = (key: string) => new Date(`${key}T12:00:00Z`);

export function CashFlowWindow({ data, today, currency, accountIds }: { data: FinanceData; today: string; currency: string; accountIds: Set<string> }) {
  const days = useMemo(() => Array.from({ length: 30 }, (_, index) => {
    const date = dateFromKey(today); date.setUTCDate(date.getUTCDate() + index);
    return { date: date.toISOString().slice(0, 10), items: [] as FlowItem[] };
  }), [today]);
  const byDate = new Map(days.map(day => [day.date, day]));
  for (const movement of data.movements) {
    if (movement.type !== 'receita' || movement.status !== 'pendente' || movement.cents <= 0 || !accountIds.has(movement.accountId)) continue;
    const day = byDate.get(movement.date); if (!day) continue;
    const account = data.accounts.find(item => item.id === movement.accountId);
    if (account?.currency !== currency) continue;
    day.items.push({ id: movement.id, title: movement.title, detail: `A receber · ${account.name}`, cents: movement.cents, kind: 'income' });
  }
  const alerts = buildDueAlerts(data, today, currency, accountIds, 30);
  for (const alert of alerts) {
    const day = byDate.get(alert.dueDate); if (!day) continue;
    day.items.push({ id: alert.id, title: alert.title, detail: alert.kind === 'card' ? `Fatura · ${alert.detail}` : `A pagar · ${alert.detail}`, cents: alert.cents, kind: alert.kind === 'card' ? 'card' : 'expense' });
  }
  const [selected, setSelected] = useState(today);
  const selectedItems = byDate.get(selected)?.items || [];
  const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const firstOffset = dateFromKey(days[0].date).getUTCDay();
  const padding = Array.from({ length: firstOffset });
  const selectedNet = selectedItems.reduce((sum, item) => sum + (item.kind === 'income' ? item.cents : -item.cents), 0);
  const totalIn = days.reduce((sum, day) => sum + day.items.filter(item => item.kind === 'income').reduce((n, item) => n + item.cents, 0), 0);
  const totalOut = days.reduce((sum, day) => sum + day.items.filter(item => item.kind !== 'income').reduce((n, item) => n + item.cents, 0), 0);

  return <section className="cashflow-window panel" aria-labelledby="cashflow-window-title">
    <div className="cashflow-heading"><div><span className="eyebrow">PLANEJAMENTO DO MÊS</span><h2 id="cashflow-window-title">Fluxo previsto · próximos 30 dias</h2><p>Contas, recebimentos e faturas pelas datas cadastradas. Selecione um dia para conferir os itens.</p></div><div className="cashflow-totals"><span><ArrowDownLeft size={15}/>{money(totalIn, currency)} a receber</span><span><ArrowUpRight size={15}/>{money(totalOut, currency)} a pagar</span></div></div>
    <div className="cashflow-calendar" role="group" aria-label="Calendário de compromissos financeiros dos próximos trinta dias">
      {weekdays.map(day => <span className="cashflow-weekday" key={day}>{day}</span>)}
      {padding.map((_, index) => <span className="cashflow-day is-empty" aria-hidden="true" key={`pad-${index}`}/>) }
      {days.map(day => {
        const incoming = day.items.filter(item => item.kind === 'income').reduce((sum, item) => sum + item.cents, 0);
        const outgoing = day.items.filter(item => item.kind !== 'income').reduce((sum, item) => sum + item.cents, 0);
        const date = dateFromKey(day.date);
        const label = `${weekdays[date.getUTCDay()]}, ${date.getUTCDate()} de ${date.toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' })}: ${day.items.length ? `${day.items.length} item(ns), ${money(incoming, currency)} a receber e ${money(outgoing, currency)} a pagar` : 'sem contas ou recebimentos previstos'}`;
        return <button type="button" aria-label={label} aria-pressed={selected === day.date} className={`cashflow-day${selected === day.date ? ' is-selected' : ''}${outgoing > incoming ? ' has-outflow' : incoming > outgoing ? ' has-inflow' : ''}`} key={day.date} onClick={() => setSelected(day.date)}><b>{date.getUTCDate()}</b>{day.items.length > 0 && <span><i className={incoming ? 'income' : ''}/><i className={outgoing ? 'outcome' : ''}/></span>}</button>;
      })}
    </div>
    <div className="cashflow-day-detail" aria-live="polite"><div><b>{new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' }).format(dateFromKey(selected))}</b><strong className={selectedNet < 0 ? 'is-negative' : 'is-positive'}>{selectedNet < 0 ? '− ' : '+ '}{money(Math.abs(selectedNet), currency)}</strong></div>{selectedItems.length ? <ul>{selectedItems.map(item => <li key={item.id}><span>{item.kind === 'income' ? <ArrowDownLeft size={16}/> : item.kind === 'card' ? <CreditCard size={16}/> : <ArrowUpRight size={16}/>}<span>{item.title}<small>{item.detail}</small></span></span><b>{item.kind === 'income' ? '+ ' : '− '}{money(item.cents, currency)}</b></li>)}</ul> : <p>Nenhum pagamento ou recebimento previsto para este dia.</p>}</div>
    <small className="cashflow-footnote">Valores previstos usam os vencimentos e situações dos lançamentos registrados; podem mudar quando você editar ou quitar uma conta. Isto não é uma previsão de saldo.</small>
  </section>;
}
