import { useState } from 'react';
import { CreditCard } from 'lucide-react';
import { money, type FinanceData } from './finance-data';
import { summarizeInstallments } from './card-installments';

const monthFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const monthLabel = (month: string) => monthFormatter.format(new Date(month + '-01T00:00:00Z'));

export function InstallmentsScreen({ data, currentMonth, onOpenInvoice }: {
  data: FinanceData;
  currentMonth: string;
  onOpenInvoice: (cardId: string, month: string) => void;
}) {
  const [card, setCard] = useState('');
  const [status, setStatus] = useState('open');
  const { purchases, months, outstanding } = summarizeInstallments(data, card);
  const future = [...months].filter(([month]) => month > currentMonth).sort(([a], [b]) => a.localeCompare(b));
  const previousOpen = [...months].filter(([month]) => month < currentMonth).reduce((sum, [, cents]) => sum + cents, 0);
  const visible = purchases.filter(purchase =>
    status === 'all' || (status === 'open' ? purchase.remaining > 0 : purchase.remaining === 0));

  return <section className="installments-screen" aria-labelledby="installments-title">
    <header className="installments-heading">
      <span className="installments-heading-icon" aria-hidden="true"><CreditCard size={22}/></span>
      <div>
        <h2 id="installments-title">Parcelamentos</h2>
        <p>Veja o que já pagou e o que falta pagar nos cartões.</p>
      </div>
    </header>
    <div className="installments-summary">
      <div className="panel"><span>Total em aberto</span><strong>{money(outstanding)}</strong></div>
      <div className="panel"><span>Na fatura deste mês</span><strong>{money(months.get(currentMonth) ?? 0)}</strong></div>
      <div className="panel"><span>Nos próximos meses</span><strong>{money(future.reduce((sum, [, cents]) => sum + cents, 0))}</strong></div>
      {previousOpen > 0 && <div className="panel"><span>Em faturas anteriores</span><strong>{money(previousOpen)}</strong></div>}
    </div>
    <p className="installments-note">Parcelas de faturas quitadas contam como pagas. Consulte a fatura para ver pagamentos parciais, estornos e outros créditos.</p>
    {future.length > 0 && <details className="panel installments-forecast" open>
      <summary>Compromissos por mês</summary>
      <ul>{future.map(([month, cents]) => <li key={month}><span>{monthLabel(month)}</span><strong>{money(cents)}</strong></li>)}</ul>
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
      {visible.map(({ key, first, installments, paid, remaining, total, outstanding: balance, next, lastMonth }) => {
        const cardName = data.cards.find(item => item.id === first.cardId)?.name ?? 'Cartão indisponível';
        const completeGroup = new Set(installments.map(item => item.installment)).size === first.installments;
        return <details className="panel installments-purchase" key={key}>
          <summary>
            <span><strong>{first.title}</strong><small>{cardName} · {first.purchaseId ? `${paid} ${paid === 1 ? "paga" : "pagas"} · ${remaining} em aberto` : `Parcela ${first.installment} de ${first.installments} · vínculo não identificado`}</small></span>
            <span className="installments-amount"><strong>{money(remaining ? balance : total)}</strong><small>{remaining ? 'Em aberto' : 'Pago'}</small></span>
          </summary>
          <div className="installments-detail">
            <p>{completeGroup ? 'Total da compra' : 'Total das parcelas registradas'} <strong>{money(total)}</strong>
              {next && <> · Próxima em aberto {monthLabel(next.month)}</>}
              {' · Última registrada em '}{monthLabel(lastMonth)}
            </p>
            <ul>{installments.map(item => <li key={item.id}>
              <span><strong>Parcela {item.installment}/{item.installments}</strong><small>{monthLabel(item.month)}</small></span>
              <span><strong>{money(item.cents)}</strong><small>{item.status === 'paga' ? 'Paga' : 'Em aberto'}</small></span>
              <button className="capture" type="button" onClick={() => onOpenInvoice(item.cardId, item.month)} aria-label={`Abrir fatura de ${monthLabel(item.month)} de ${cardName}`}>Abrir fatura</button>
            </li>)}</ul>
          </div>
        </details>;
      })}
      {!visible.length && <p className="panel installments-empty">Nenhum parcelamento para os filtros selecionados.</p>}
    </div>
  </section>;
}
