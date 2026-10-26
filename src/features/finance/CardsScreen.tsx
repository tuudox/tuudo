import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, CreditCard, Search } from 'lucide-react';
import { cardInvoiceStatus, invoiceTotals, invoiceOutstanding, money, type CardCharge, type FinanceData } from './finance-data';

import {CardOperationDialog,type CardOperation} from './CardOperationDialog';
import {InvoiceReconciliation} from './InvoiceReconciliation';
export function CardsScreen({data, month, onMonthChange,onChange,initialCardId=''}: {data: FinanceData; month: string; onMonthChange: (month: string) => void;onChange:(d:FinanceData)=>void;initialCardId?:string}) {
  const [operation,setOperation]=useState<{charge:CardCharge;kind:CardOperation}|null>(null);
  const payment=useRef<HTMLDivElement>(null);
  const [cardId, setCardId] = useState(initialCardId || 'todos');
  useEffect(()=>{if(cardId!=='todos'){payment.current?.focus();payment.current?.scrollIntoView({block:'start'});}},[cardId]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('todos');
  const cards = data.cards.filter(c => cardId === 'todos' || c.id === cardId);
  const ids = new Set(cards.map(c => c.id));
  const monthly = data.charges.filter(c => ids.has(c.cardId) && c.month === month);
  const totals = invoiceTotals(monthly);
  const future = data.charges.filter(c => ids.has(c.cardId) && c.month > month && c.status === 'aberta');
  const futureMonths = [...new Set(future.map(c => c.month))].sort();
  const filtered = monthly.filter(c => (status === 'todos' || c.status === status) && `${c.title} ${c.category}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))).sort((a,b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const labelMonth = (m: string) => new Intl.DateTimeFormat('pt-BR', {month:'long', year:'numeric'}).format(new Date(`${m}-15T12:00:00`));
  function shift(delta: number) {
    const date = new Date(`${month}-15T12:00:00`); date.setMonth(date.getMonth() + delta);
    onMonthChange(`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`);
  }
  return <div className="cards-screen">
    <div className="finance-period"><div className="finance-month"><button aria-label="Fatura anterior" onClick={() => shift(-1)}><ChevronLeft size={20}/></button><h2 aria-live="polite">{labelMonth(month)}</h2><button aria-label="Próxima fatura" onClick={() => shift(1)}><ChevronRight size={20}/></button></div><label>Cartão<select aria-label="Cartão" value={cardId} onChange={e => setCardId(e.target.value)}><option value="todos">Todos os cartões</option>{data.cards.map(c => <option key={c.id} value={c.id}>{c.name}{c.active ? '' : ' · inativo'}</option>)}</select></label></div>
    <div ref={payment} tabIndex={-1} aria-label="Fatura selecionada">{cardId!=='todos'?<InvoiceReconciliation key={cardId+month} data={data} cardId={cardId} month={month} onChange={onChange}/>:<p className="entry-notice">Abra um cartão para definir a conta de pagamento e conciliar esta fatura.</p>}</div>
    <section className="cards-invoice-summary" aria-label="Resumo das faturas"><div><h2>Faturas de {labelMonth(month)}</h2><p>Total dos lançamentos no mês de referência</p><strong>{money(totals.total)}</strong></div><dl><div><dt>Registros em aberto</dt><dd>{money(totals.open)}</dd></div><div><dt>Registros pagos</dt><dd>{money(totals.paid)}</dd></div></dl><small>A situação é a informada nos lançamentos; não há confirmação bancária. Faturas com conta definida entram na projeção, descontando pagamentos vinculados. Os totais acima mostram os registros originais; consulte o saldo conciliado ao abrir um cartão.</small></section>
    <section aria-label="Faturas por cartão"><div className="finance-section-title"><h2>Seus cartões</h2><span>{cards.length} {cards.length === 1 ? 'cartão' : 'cartões'}</span></div><p className="finance-scope">“Fatura quitada” significa que o pagamento foi registrado no TUUDO. “Compras pagas” indica apenas a situação dos lançamentos da fatura.</p><div className="cards-grid">{cards.map(c => {
      const charges = monthly.filter(x => x.cardId === c.id);
      const amounts = invoiceTotals(charges);
      const settledHere=charges.length>0&&invoiceOutstanding(data,c.id,month)===0&&Boolean(data.invoiceLinks?.some(l=>l.cardId===c.id&&l.month===month&&l.movementIds.length>0));
      const invoiceStatus=cardInvoiceStatus(charges,settledHere);
      return <article className="card-invoice" key={c.id}><button type="button" className="card-open-target" aria-label={'Ver fatura de '+c.name} onClick={()=>{setCardId(c.id);setQuery('');setStatus('todos');}}/><div className="card-invoice-heading"><CreditCard size={23}/><span>{invoiceStatus}</span></div><h3>{c.name}</h3><p>{c.bank || 'Banco não informado'}{c.active ? '' : ' · Inativo'}</p><strong>{money(amounts.total)}</strong><dl><div><dt>Fechamento</dt><dd>Dia {c.closingDay}</dd></div><div><dt>Vencimento</dt><dd>Dia {c.dueDay}</dd></div><div><dt>Limite cadastrado</dt><dd>{money(c.limit)}</dd></div></dl><p className="card-view-hint">Ver compras desta fatura →</p></article>;
    })}</div>{!cards.length && <p className="finance-empty">Nenhum cartão cadastrado. Adicione um em Cadastros.</p>}</section>
    <section tabIndex={-1} aria-labelledby="card-ledger-title" className="panel finance-ledger"><div className="finance-section-title"><h2 id="card-ledger-title">{cardId === 'todos' ? 'Compras e parcelas da fatura' : 'Fatura · '+data.cards.find(c=>c.id===cardId)?.name}</h2>{cardId!=='todos'&&<button className="capture" onClick={()=>{setCardId('todos');setQuery('');setStatus('todos');}}>Ver todos os cartões</button>}<span>{filtered.length} de {monthly.length} registros</span></div><div className="finance-filters"><label className="finance-search"><Search size={17}/><input aria-label="Buscar compras" placeholder="Buscar compra ou categoria" value={query} onChange={e => setQuery(e.target.value)}/></label><label>Situação<select aria-label="Situação da compra" value={status} onChange={e => setStatus(e.target.value)}><option value="todos">Todas</option><option value="aberta">Em aberto</option><option value="paga">Paga</option></select></label></div><p className="finance-scope">Cada linha soma apenas o valor da parcela desta fatura, sem repetir o valor total da compra. A data mostrada é a data original da compra.</p>
    {filtered.slice(0,100).map(c => <article className="finance-movement" key={c.id}><div className="finance-description"><h3>{c.title}</h3><p>{c.date.split('-').reverse().join('/')} · {c.category} · {data.cards.find(card => card.id === c.cardId)?.name}</p><span className="installment-label">{c.refundOf?'Crédito de estorno':c.recurringId?'Recorrente mensal':c.installments > 1 ? `Parcela ${c.installment} de ${c.installments}` : 'À vista'}</span></div><div className="finance-value"><strong>{money(c.cents)}</strong><span>{c.status === 'aberta' ? 'Em aberto' : 'Paga'}</span></div><div className="card-row-actions"><button className="capture" aria-label={'Editar compra '+c.title} onClick={()=>setOperation({charge:c,kind:'edit'})}>Editar</button><button className="capture" aria-label={'Excluir compra '+c.title} onClick={()=>setOperation({charge:c,kind:'delete'})}>Excluir</button>{c.cents>0&&<button className="capture" aria-label={'Estornar compra '+c.title} onClick={()=>setOperation({charge:c,kind:'refund'})}>Estornar</button>}</div></article>)}{!filtered.length && <p className="finance-empty">Nenhuma compra com esses filtros. Escolha outra fatura, cartão ou busca.</p>}{filtered.length>100 && <p>Mostrando os primeiros 100 registros. Refine os filtros para consultar os demais.</p>}</section>

    <section className="panel cards-future"><div className="finance-section-title"><h2>Próximas faturas</h2><span>Em aberto após {labelMonth(month)}</span></div><p className="finance-scope">Compras e parcelas cadastradas. Recorrências têm previsão inicial de 12 meses, ampliada ao consultar períodos futuros.</p>{futureMonths.map(m => <div className="cards-future-row" key={m}><button onClick={() => onMonthChange(m)} aria-label={`Ver fatura de ${labelMonth(m)}`}>{labelMonth(m)} <ChevronRight size={16}/></button><strong>{money(invoiceTotals(future.filter(c => c.month === m)).open)}</strong></div>)}{!futureMonths.length && <p className="finance-empty">Nenhuma parcela futura em aberto para os cartões selecionados.</p>}</section>
    {operation&&<CardOperationDialog data={data} charge={operation.charge} operation={operation.kind} onSave={onChange} onClose={()=>setOperation(null)}/>}
  </div>;
}
