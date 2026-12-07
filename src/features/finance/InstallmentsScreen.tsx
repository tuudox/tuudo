import { useState } from 'react';
import { CreditCard } from 'lucide-react';
import { type CardCharge, type FinanceData } from './finance-data';
import { summarizeInstallments } from './card-installments';
import { MoneyValue } from './MoneyValue';

const monthFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const monthLabel = (month: string) => monthFormatter.format(new Date(month + '-01T00:00:00Z'));

function MonthInstallments({ charges, month, cardNames, onOpenInvoice }: {
  charges: CardCharge[];
  month: string;
  cardNames: Map<string, string>;
  onOpenInvoice: (cardId: string, month: string) => void;
}) {
  return <div className="installments-detail installments-month-detail" role="region" aria-label={`Parcelas em aberto de ${monthLabel(month)}`}>
    {charges.length ? <ul>{charges.map(item => <li key={item.id}>
      <span><strong>{item.title}</strong><small>{cardNames.get(item.cardId) ?? 'Cartão indisponível'} · Parcela {item.installment}/{item.installments}</small></span>
      <span><strong><MoneyValue cents={item.cents} /></strong></span>
      <button className="capture" type="button" onClick={() => onOpenInvoice(item.cardId, item.month)}>Abrir fatura</button>
    </li>)}</ul> : <p>Nenhuma parcela em aberto neste mês.</p>}
  </div>;
}

export function InstallmentsScreen({ data, currentMonth, onOpenInvoice }: {
  data: FinanceData;
  currentMonth: string;
  onOpenInvoice: (cardId: string, month: string) => void;
}) {
  const [card, setCard] = useState('');
  const [status, setStatus] = useState('open');
  const [visibleCount, setVisibleCount] = useState(20);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const { purchases, months, outstanding } = summarizeInstallments(data, card);
  const cardNames = new Map(data.cards.map(item => [item.id, item.name]));
  const selectedCharges = selectedMonth
    ? purchases.flatMap(purchase => purchase.installments.filter(item => item.month === selectedMonth && item.status === 'aberta'))
    : [];
  const toggleMonth = (month: string) => setSelectedMonth(current => current === month ? null : month);
  const monthDetails = selectedMonth && <MonthInstallments charges={selectedCharges} month={selectedMonth} cardNames={cardNames} onOpenInvoice={onOpenInvoice}/>;
  const future = [...months].filter(([month]) => month > currentMonth).sort(([a], [b]) => a.localeCompare(b));
  const previousOpen = [...months].filter(([month]) => month < currentMonth).reduce((sum, [, cents]) => sum + cents, 0);
  const visible = purchases.filter(purchase =>
    status === 'all' || (status === 'open' ? purchase.remaining > 0 : purchase.remaining === 0));
  const shown = visible.slice(0, visibleCount);

  return <section className="installments-screen" aria-labelledby="installments-title">
    <div className="installments-heading">
      <span className="installments-heading-icon" aria-hidden="true"><CreditCard size={22}/></span>
      <div>
        <h2 id="installments-title">Parcelamentos</h2>
        <p>Veja o que já pagou e o que falta pagar nos cartões.</p>
      </div>
    </div>
    <dl className="panel installments-summary">
      <div><dt>Total em aberto</dt><dd><MoneyValue cents={outstanding} /></dd></div>
      <div><dt>Na fatura deste mês</dt><dd><button className="installments-current-month" type="button" aria-expanded={selectedMonth === currentMonth} onClick={() => toggleMonth(currentMonth)}><MoneyValue cents={months.get(currentMonth) ?? 0} /><span className="sr-only"> · Ver parcelas deste mês</span></button></dd></div>
      <div><dt>Nos próximos meses</dt><dd><MoneyValue cents={future.reduce((sum, [, cents]) => sum + cents, 0)} /></dd></div>
      {previousOpen > 0 && <div><dt>Em faturas anteriores</dt><dd><MoneyValue cents={previousOpen} /></dd></div>}
    </dl>
    {selectedMonth === currentMonth && monthDetails}
    {future.length > 0 && <details className="panel installments-forecast">
      <summary>Compromissos por mês</summary>
      <ul>{future.map(([month, cents]) => <li key={month}>
        <button type="button" className="installments-month-button" aria-expanded={selectedMonth === month} onClick={() => toggleMonth(month)}>
          <span>{monthLabel(month)}</span><strong><MoneyValue cents={cents} /></strong>
        </button>
        {selectedMonth === month && monthDetails}
      </li>)}</ul>
    </details>}
    <div className="installments-filters">
      <label>Cartão<select value={card} onChange={event => setCard(event.target.value)}>
        <option value="">Todos os cartões</option>
        {data.cards.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>Situação<select value={status} onChange={event => setStatus(event.target.value)}>
        <option value="open">Em aberto</option>
        <option value="paid">Pagos</option>
        <option value="all">Todos</option>
      </select></label>
    </div>
    <div className="installments-purchases">
      {shown.map(({ key, first, installments, paid, remaining, total, outstanding: balance, next, lastMonth }) => {
        const cardName = cardNames.get(first.cardId) ?? 'Cartão indisponível';
        const completeGroup = new Set(installments.map(item => item.installment)).size === first.installments;
        return <details className="panel installments-purchase" key={key}>
          <summary>
            <span><strong>{first.title}</strong><small>{cardName} · {first.purchaseId ? `${paid} ${paid === 1 ? "paga" : "pagas"} · ${remaining} em aberto` : `Parcela ${first.installment} de ${first.installments} · vínculo não identificado`}</small></span>
            <span className="installments-amount"><strong><MoneyValue cents={remaining ? balance : total} /></strong><small>{remaining ? 'Em aberto' : 'Pago'}</small></span>
          </summary>
          <div className="installments-detail">
            <p>{completeGroup ? 'Total da compra' : 'Total das parcelas registradas'} <strong><MoneyValue cents={total} /></strong>
              {next && <> · Próxima em aberto {monthLabel(next.month)}</>}
              {' · Última registrada em '}{monthLabel(lastMonth)}
            </p>
            <ul>{installments.map(item => <li key={item.id}>
              <span><strong>Parcela {item.installment}/{item.installments}</strong><small>{monthLabel(item.month)}</small></span>
              <span><strong><MoneyValue cents={item.cents} /></strong><small>{item.status === 'paga' ? 'Paga' : 'Em aberto'}</small></span>
              <button className="capture" type="button" onClick={() => onOpenInvoice(item.cardId, item.month)} aria-label={`Abrir fatura de ${monthLabel(item.month)} de ${cardName}`}>Abrir fatura</button>
            </li>)}</ul>
          </div>
        </details>;
      })}
      {!visible.length && <p className="panel installments-empty">Nenhum parcelamento para os filtros selecionados.</p>}
      {visible.length > shown.length && <button type="button" className="capture" onClick={() => setVisibleCount(count => count + 20)}>Carregar mais parcelamentos</button>}
    </div>
    <p className="installments-note">Parcelas de faturas quitadas contam como pagas. Pagamentos parciais e estornos podem ser conferidos na fatura.</p>
  </section>;
}
