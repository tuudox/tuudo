import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarClock, CreditCard, ReceiptText, SlidersHorizontal } from 'lucide-react';
import { money, type FinanceData } from './finance-data';
import { confirmDueBillPayment, dueStatus, type DueAlert } from './due-alerts';
import { InvoicePaymentDialog } from './InvoiceReconciliation';
import type { DueAlertPreferences } from './due-alert-preferences';

function ConfirmBillDialog({ data, alert, onChange, onClose }: { data: FinanceData; alert: DueAlert; onChange: (data: FinanceData) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  const account = data.accounts.find(item => item.id === alert.accountId);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog ref={ref} className="modal entry-modal due-bill-dialog" aria-labelledby="due-bill-title" onCancel={onClose}>
    <form onSubmit={event => {
      event.preventDefault();
      if (!alert.movementId) { setError('Não foi possível localizar o lançamento.'); return; }
      try { onChange(confirmDueBillPayment(data, alert.movementId)); onClose(); }
      catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível confirmar o pagamento.'); }
    }}>
      <h2 id="due-bill-title">Confirmar pagamento</h2>
      <p>{alert.title} · {alert.dueDate.split('-').reverse().join('/')}</p>
      <dl className="due-bill-confirmation"><div><dt>Valor registrado</dt><dd>{money(alert.cents, alert.currency)}</dd></div><div><dt>Conta debitada</dt><dd>{account?.name || 'Conta não encontrada'}</dd></div></dl>
      <p className="entry-notice">Ao confirmar, o lançamento será marcado como pago e o saldo da conta será atualizado uma vez.</p>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="modal-actions"><button className="capture" type="button" onClick={onClose}>Cancelar</button><button className="primary" disabled={!account}>Confirmar como pago</button></div>
    </form>
  </dialog>;
}

export function DueAlerts({ alerts, data, currency, preferences, onPreferencesChange, onChange, onOpen }: { alerts: DueAlert[]; data: FinanceData; currency: string; preferences: DueAlertPreferences; onPreferencesChange: (preferences: DueAlertPreferences) => void; onChange: (data: FinanceData) => void; onOpen: (alert: DueAlert) => void }) {
  const formatter = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
  const [paying, setPaying] = useState<DueAlert | null>(null);
  const [configuring, setConfiguring] = useState(false);
  const availableAccounts = data.accounts.filter(account => !account.archived && account.currency === currency);
  const availableCards = data.cards.filter(card => card.active);
  function toggleExcluded(kind: 'account' | 'card', id: string, checked: boolean) {
    const key = kind === 'account' ? 'excludedAccountIds' : 'excludedCardIds';
    const current = preferences[key];
    const excluded = checked ? current.filter(item => item !== id) : [...new Set([...current, id])];
    onPreferencesChange({ ...preferences, [key]: excluded });
  }
  return <section className="due-alerts panel" aria-label="Contas e faturas a vencer">
    <div className="due-alerts-heading">
      <div className="due-alerts-title"><span className="due-alerts-icon"><CalendarClock size={20}/></span><div><h2>Contas e faturas a vencer</h2><p>Vencidas e com vencimento nos próximos {preferences.daysAhead} dias</p></div></div>
      <div className="due-alerts-tools"><span className="due-alerts-count" aria-label={`${alerts.length} vencimentos`}>{alerts.length}</span><button type="button" className="due-alerts-settings" aria-expanded={configuring} onClick={() => setConfiguring(value => !value)}><SlidersHorizontal size={16}/><span>{configuring ? 'Fechar' : 'Configurar'}</span></button></div>
    </div>
    {configuring && <div className="due-alert-settings" aria-label="Configurações dos lembretes"><label className="due-alert-horizon">Antecedência<select aria-label="Antecedência dos lembretes" value={preferences.daysAhead} onChange={event => onPreferencesChange({ ...preferences, daysAhead: Number(event.target.value) as DueAlertPreferences['daysAhead'] })}><option value="3">Próximos 3 dias</option><option value="7">Próximos 7 dias</option><option value="14">Próximos 14 dias</option><option value="30">Próximos 30 dias</option></select></label><fieldset><legend>Contas · {currency}</legend>{availableAccounts.length ? availableAccounts.map(account => <label key={account.id}><input type="checkbox" checked={!preferences.excludedAccountIds.includes(account.id)} onChange={event => toggleExcluded('account', account.id, event.target.checked)}/><span>{account.name}</span></label>) : <small>Nenhuma conta nesta moeda.</small>}</fieldset><fieldset><legend>Cartões e faturas</legend>{availableCards.length ? availableCards.map(card => <label key={card.id}><input type="checkbox" checked={!preferences.excludedCardIds.includes(card.id)} onChange={event => toggleExcluded('card', card.id, event.target.checked)}/><span>{card.name}</span></label>) : <small>Nenhum cartão cadastrado.</small>}</fieldset><p>As preferências ficam salvas neste dispositivo. Os lembretes aparecem dentro de Finanças quando você abrir o app.</p></div>}
    {alerts.length ? <>
      <ul className="due-alerts-list">{alerts.slice(0, 6).map(alert => {
        const overdue = alert.daysUntilDue < 0;
        const dueToday = alert.daysUntilDue === 0;
        return <li key={alert.id} className={overdue ? 'overdue' : dueToday ? 'due-today' : ''}>
          <span className="due-alerts-kind" aria-hidden="true">{alert.kind === 'card' ? <CreditCard size={18}/> : <ReceiptText size={18}/>}</span>
          <span className="due-alerts-description"><strong>{alert.title}</strong><small>{alert.detail}</small></span>
          <span className="due-alerts-date"><strong>{dueStatus(alert.daysUntilDue)}</strong><small>{formatter.format(new Date(`${alert.dueDate}T12:00:00`))}</small></span>
          <strong className="due-alerts-amount">{money(alert.cents, alert.currency)}</strong>
          <div className="due-alerts-actions">
            <button type="button" className="capture due-alerts-pay" aria-label={`Pagar ${alert.title}`} onClick={() => setPaying(alert)}>{alert.kind === 'card' ? 'Pagar fatura' : 'Marcar como paga'}</button>
            <button type="button" className="due-alerts-open" aria-label={`Abrir ${alert.title}`} onClick={() => onOpen(alert)}><ArrowRight size={17}/></button>
          </div>
        </li>;
      })}</ul>
      {alerts.length > 6 && <p className="due-alerts-more">Mostrando os 6 vencimentos mais próximos de {alerts.length} em aberto.</p>}
    </> : <p className="due-alerts-clear">Tudo em dia: nenhuma conta ou fatura vence nos próximos {preferences.daysAhead} dias.</p>}
    {paying?.kind === 'account' && <ConfirmBillDialog key={paying.id} data={data} alert={paying} onChange={onChange} onClose={() => setPaying(null)}/>}
    {paying?.kind === 'card' && paying.cardId && paying.cardMonth && <InvoicePaymentDialog key={paying.id} data={data} cardId={paying.cardId} month={paying.cardMonth} onChange={onChange} onClose={() => setPaying(null)}/>}
  </section>;
}
