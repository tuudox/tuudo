import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRightLeft,Check, Pencil, Plus, Search, Trash2} from 'lucide-react';
import {money,type FinanceData} from './finance-data';
import {suggestInvoiceMonth} from './card-actions';
import {readAmount,saveEntry,saveCardPurchase,createRecurringExpense,editRecurringExpense,editLegacyRecurringExpense,removeEntry,maskAmount,isLegacyRecurringExpense,legacyExpenseSeries,type EntryInput,type CardPurchaseInput} from './entry-actions';

function EntryForm({data,entry,onClose,onSave,onSaveCard}:{data:FinanceData;entry:EntryInput|null;month:string;onClose:()=>void;onSave:(value:EntryInput)=>void;onSaveCard:(value:CardPurchaseInput)=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  const [type,setType]=useState<EntryInput['type']|'cartao'>(entry?.type||'despesa');
  const [error,setError]=useState('');
  const [amount,setAmount]=useState(entry?maskAmount(String(entry.cents)):'');
  const [title,setTitle]=useState(entry?.title||'');
  const [category,setCategory]=useState(entry?.category||'');
  const [suggesting,setSuggesting]=useState(false);
  const [accountId,setAccountId]=useState(entry?.accountId||data.accounts.find(a=>!a.archived)?.id||'');
  const [cardId,setCardId]=useState('');
  const [date,setDate]=useState(()=>entry?.date||new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()));
  const [invoiceOverride,setInvoiceOverride]=useState('');
  const [amountMode,setAmountMode]=useState<'total'|'installment'>('total');
  const [recurring,setRecurring]=useState(false);
  const [expenseRecurring,setExpenseRecurring]=useState(false);
  const [recurrenceScope,setRecurrenceScope]=useState<'one'|'future'>('one');
  const recurrenceAvailable=Boolean(entry?.recurringId||(entry&&isLegacyRecurringExpense(data,entry)));
  const suggestedInvoice=suggestInvoiceMonth(data,cardId,date);
  const invoiceMonth=invoiceOverride||suggestedInvoice;
  useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>dialog?.close();},[]);
  const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
  const history=type==='cartao'?data.charges.filter(c=>c.cents>0&&!c.refundOf):type==='transferencia'?[]:data.movements.filter(m=>m.type===type);
  const seen=new Set<string>();
  const normalizedTitle=normalize(title.trim());
  const suggestions=history.toSorted((a,b)=>{
    const exactA=normalize(a.title)===normalizedTitle, exactB=normalize(b.title)===normalizedTitle;
    return Number(exactB)-Number(exactA)||(b.recordedAt||b.date).localeCompare(a.recordedAt||a.date);
  }).filter(m=>{const key=normalize(m.title)+'|'+m.category;if(seen.has(key))return false;seen.add(key);return title.trim().length>=2&&normalize(m.title).includes(normalizedTitle);}).slice(0,6);
  const categories=[...new Set([...data.movements.map(m=>m.category),...data.charges.map(c=>c.category),'Alimentação','Moradia','Trabalho','Saúde','Transporte','Lazer'])].sort();
  return <dialog className="modal entry-modal" ref={ref} aria-labelledby="entry-title" onCancel={onClose}><form onSubmit={e=>{
    e.preventDefault();setError('');
    const form=new FormData(e.currentTarget);
    try{
      if(type==='cartao') {onSaveCard({id:crypto.randomUUID(),cardId:String(form.get('cardId')||''),title,category,date:String(form.get('date')),month:String(form.get('invoiceMonth')),cents:readAmount(amount),installments:recurring?1:Number(form.get('installments')),amountMode,recurring});return;}
      onSave({id:entry?.id||crypto.randomUUID(),type,title,date:String(form.get('date')),cents:readAmount(amount),accountId:String(form.get('accountId')),toId:String(form.get('toId')||''),category,status:form.get('status')==='pago'?'pago':'pendente',recurring:type==='despesa'&&expenseRecurring,recurringId:entry?.recurringId,occurrenceMonth:entry?.occurrenceMonth,recurrenceScope:recurrenceAvailable?recurrenceScope:undefined});
    }catch(err){setError(err instanceof Error?err.message:'Não foi possível salvar. Revise os campos.');}
  }}><h2 id="entry-title">{entry?'Editar lançamento':'Novo lançamento'}</h2>
    <label>Tipo<select aria-label="Tipo" name="type" disabled={Boolean(entry?.recurringId)} value={type} onChange={e=>{setType(e.target.value as EntryInput['type']|'cartao');setSuggesting(false);}}><option value="despesa">Despesa</option><option value="receita">Receita</option><option value="transferencia">Transferência</option>{!entry&&<option value="cartao">Compra no cartão</option>}</select></label>
    <label>Descrição<input autoFocus name="title" required maxLength={160} value={title} autoComplete="off" onChange={e=>{setTitle(e.target.value);setSuggesting(true);}} placeholder="Ex.: compra no mercado"/></label>
    {suggesting&&suggestions.length>0&&<ul className="entry-suggestions" aria-label="Descrições anteriores">{suggestions.map(m=><li key={m.title+'|'+m.category}><button type="button" onClick={()=>{setTitle(m.title);setCategory(m.category);setAmount(maskAmount(String(Math.abs(m.cents))));if('accountId' in m)setAccountId(m.accountId);if('cardId' in m){setCardId(m.cardId);setAmountMode('installment');setInvoiceOverride('');}setSuggesting(false);}}><b>{m.title}</b><span>{m.category}</span></button></li>)}</ul>}
    <div className="entry-form-grid"><label>{type==='cartao'?(recurring?'Valor mensal':amountMode==='installment'?'Valor da parcela':'Valor total da compra'):'Valor'}<input aria-label={type==='cartao'?(recurring?'Valor mensal':amountMode==='installment'?'Valor da parcela':'Valor total da compra'):'Valor'} name="amount" inputMode="numeric" required value={amount} onChange={e=>{try{setAmount(maskAmount(e.target.value));setError('');}catch(err){setError(err instanceof Error?err.message:'Valor inválido.');}}} placeholder="0,00"/></label><label>Data<input name="date" type="date" required value={date} onChange={e=>{setDate(e.target.value);setInvoiceOverride('');}}/></label></div>
    {type==='cartao'?<><label>Cartão<select aria-label="Cartão da compra" name="cardId" required value={cardId} onChange={e=>{setCardId(e.target.value);setInvoiceOverride('');}}><option value="">Escolha o cartão</option>{data.cards.filter(c=>c.active).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Forma de cobrança<select aria-label="Forma de cobrança" value={recurring?'recurring':'purchase'} onChange={e=>setRecurring(e.target.value==='recurring')}><option value="purchase">Compra única ou parcelada</option><option value="recurring">Mensal recorrente, sem parcelas</option></select></label>{!recurring&&<label>O valor informado é<select aria-label="O valor informado é" value={amountMode} onChange={e=>setAmountMode(e.target.value as 'total'|'installment')}><option value="total">Total da compra</option><option value="installment">Valor de cada parcela</option></select></label>}<div className="entry-form-grid"><label>Primeira fatura<input aria-label="Primeira fatura" type="month" name="invoiceMonth" required min={suggestedInvoice} value={invoiceMonth} onChange={e=>setInvoiceOverride(e.target.value)}/></label>{!recurring&&<label>Parcelas<input aria-label="Parcelas" type="number" name="installments" min={1} max={120} required defaultValue={1}/></label>}</div><p className="finance-scope">Sugestão pelo fechamento e vencimento cadastrados e pelos registros pagos do cartão. Confira a fatura antes de salvar.</p></>:<label>{type==='transferencia'?'Conta de origem':'Conta'}<select aria-label={type==='transferencia'?'Conta de origem':'Conta'} name="accountId" value={accountId} onChange={e=>setAccountId(e.target.value)} required>{data.accounts.filter(a=>!a.archived||a.id===entry?.accountId||a.id===entry?.toId).map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</select></label>}
    {type==='transferencia'?<label>Conta de destino<select aria-label="Conta de destino" name="toId" required defaultValue={entry?.toId||''}><option value="">Escolha a conta de destino</option>{data.accounts.filter(a=>!a.archived||a.id===entry?.accountId||a.id===entry?.toId).map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</select></label>:<label>Categoria<input name="category" list="entry-categories" value={category} onChange={e=>setCategory(e.target.value)} maxLength={100} placeholder="Escolha ou digite uma categoria"/><datalist id="entry-categories">{categories.map(c=><option key={c} value={c}/>)}</datalist></label>}
    {type!=='cartao'&&<label>Situação<select aria-label="Situação" name="status" defaultValue={entry?.status||'pendente'}><option value="pendente">Pendente</option><option value="pago">{type==='receita'?'Recebido':type==='transferencia'?'Transferido':'Pago'}</option></select></label>}
    {type==='despesa'&&recurrenceAvailable&&<fieldset className="entry-recurrence-scope"><legend>O que deseja alterar nesta série mensal?</legend>{entry&&!entry.recurringId&&<small>Identificada pelo histórico de lançamentos com a mesma descrição, conta e categoria.</small>}<label><input type="radio" name="edit-recurrence-scope" checked={recurrenceScope==='one'} onChange={()=>setRecurrenceScope('one')}/><span><b>Somente este mês</b><small>Os outros meses continuarão iguais.</small></span></label><label><input type="radio" name="edit-recurrence-scope" checked={recurrenceScope==='future'} onChange={()=>setRecurrenceScope('future')}/><span><b>Este e os próximos meses</b><small>Os meses anteriores serão preservados.</small></span></label></fieldset>}
    {type==='despesa'&&!entry?.recurringId&&<label className="entry-recurring-toggle"><span><input type="checkbox" checked={expenseRecurring} onChange={event=>setExpenseRecurring(event.target.checked)}/> Repetir mensalmente</span><small>Cria as próximas ocorrências como pendentes. Você poderá editar esta ou esta e as próximas.</small></label>}
    <p className="finance-scope">{type==='cartao'?'Compra em reais, registrada em aberto. Na compra parcelada, escolha se o valor é total ou por parcela. Recorrências são cobranças mensais independentes, previstas inicialmente por 12 meses e ampliadas ao consultar meses futuros. Não há cobrança bancária automática.':'Digite só números; os dois últimos são os centavos. O valor usa a moeda da conta. Transferências exigem contas diferentes da mesma moeda.'}</p>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="modal-actions"><button type="button" className="capture" onClick={onClose}>Cancelar</button><button type="submit" className="primary">Salvar lançamento</button></div>
  </form></dialog>;
}
export function EntriesScreen({data,month,currency,accountFilter,focus,reviewMode=false,initialQuery='',onBackToSummary,onMonthChange,onChange,onOpenCards}:{data:FinanceData;month:string;currency:string;accountFilter:string;focus:{type:'despesa'|'receita';status:'pendente'|'pago'}|null;reviewMode?:boolean;initialQuery?:string;onBackToSummary:()=>void;onMonthChange:(m:string)=>void;onChange:(d:FinanceData)=>void;onOpenCards:(reviewCategoryOnly?:boolean)=>void}) {
  const [editing,setEditing]=useState<EntryInput|null|undefined>(undefined);
  const [deleting,setDeleting]=useState<EntryInput|null>(null);
  const deleteDialogRef=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const dialog=deleteDialogRef.current;if(!dialog)return;if(deleting&&!dialog.open)dialog.showModal();else if(!deleting&&dialog.open)dialog.close();},[deleting]);
  const focusKey=`${focus?.type||''}:${focus?.status||''}`;
  const [queryRecord,setQueryRecord]=useState({key:focusKey,value:initialQuery});
  const query=queryRecord.key===focusKey?queryRecord.value:focus? '':initialQuery;
  const setQuery=(value:string)=>setQueryRecord({key:focusKey,value});
  const [filter,setFilter]=useState('todos'),[status,setStatus]=useState('todos');
  const [focusTypeRecord,setFocusTypeRecord]=useState<{key:string;value:'despesa'|'receita'}>({key:focusKey,value:focus?.type||'despesa'});
  const focusType=focusTypeRecord.key===focusKey?focusTypeRecord.value:focus?.type||'despesa';
  const setFocusType=(value:'despesa'|'receita')=>setFocusTypeRecord({key:focusKey,value});
  const [feedback,setFeedback]=useState('');
  const [reviewFilter,setReviewFilter]=useState<'all'|'uncategorized'|'pending'|'duplicates'|'dateReview'>('all');
  const focused=focus!==null;
  const focusStatus=focus?.status||'pendente';
  const entries:EntryInput[]=[...data.movements.map(m=>({...m,toId:''})),...data.transfers.map(t=>({id:t.id,type:'transferencia' as const,title:t.title,date:t.date,cents:t.cents,accountId:t.fromId,toId:t.toId,category:'Transferência',status:t.status}))];
  const uncategorized=(entry:EntryInput)=>entry.type!=='transferencia'&&/^(outros?|sem categoria|sem classifica[cç][aã]o)$/i.test(entry.category.trim());
  const inMonth=(entry:EntryInput)=>entry.date.startsWith(month);
  const reviewable=entries.filter(entry=>inMonth(entry)&&entry.type!=='transferencia');
  const uncategorizedEntries=reviewable.filter(uncategorized).length;
  const uncategorizedCardCharges=data.charges.filter(charge=>charge.month===month&&/^(outros?|sem categoria|sem classifica[cç][aã]o)$/i.test(charge.category.trim()));
  const needsCategory=uncategorizedEntries+uncategorizedCardCharges.length;
  const pendingCount=reviewable.filter(entry=>entry.status==='pendente').length;
  const duplicateKey=(entry:EntryInput)=>`${entry.type}|${entry.accountId}|${entry.cents}|${entry.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g,' ').trim()}`;
  const duplicateGroups=new Map<string,EntryInput[]>();
  for(const entry of reviewable){const key=duplicateKey(entry);duplicateGroups.set(key,[...(duplicateGroups.get(key)||[]),entry]);}
  const duplicateIds=new Set<string>();
  for(const group of duplicateGroups.values()){
    const ordered=[...group].sort((a,b)=>a.date.localeCompare(b.date));
    for(let index=1;index<ordered.length;index++){
      const days=(Date.parse(`${ordered[index].date}T00:00:00Z`)-Date.parse(`${ordered[index-1].date}T00:00:00Z`))/86400000;
      if(days<=1){duplicateIds.add(ordered[index].id);duplicateIds.add(ordered[index-1].id);}
    }
  }
  const duplicateCount=duplicateIds.size;
  const [todayKey]=useState(()=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return `${parts.find(part=>part.type==='year')?.value}-${parts.find(part=>part.type==='month')?.value}-${parts.find(part=>part.type==='day')?.value}`;});
  const futurePaidCount=reviewable.filter(entry=>entry.status==='pago'&&entry.date>todayKey).length;
  const needsReview=(entry:EntryInput)=>entry.status==='pago'&&entry.date>todayKey;
  const filtered=entries.filter(e=>(focused?e.status===focusStatus&&e.type===focusType&&inMonth(e)&&(accountFilter==='todas'||e.accountId===accountFilter)&&data.accounts.find(account=>account.id===e.accountId)?.currency===currency:inMonth(e)&&(reviewMode?e.type!=='transferencia'&&(reviewFilter==='all'||(reviewFilter==='uncategorized'?uncategorized(e):reviewFilter==='pending'?e.status==='pendente':reviewFilter==='duplicates'?duplicateIds.has(e.id):needsReview(e))):(filter==='todos'||e.type===filter)&&(status==='todos'||e.status===status)))&&`${e.title} ${e.category}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))).sort((a,b)=>focused?a.date.localeCompare(b.date)||a.id.localeCompare(b.id):b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
  function save(value:EntryInput){const next=value.recurrenceScope==='future'?(value.recurringId?editRecurringExpense(data,value,'future'):editLegacyRecurringExpense(data,value)):value.recurring?createRecurringExpense(data,value):saveEntry(data,value);onChange(next);setEditing(undefined);setFeedback(value.recurring&&!value.recurringId?'Despesa mensal cadastrada e próximas ocorrências geradas.':value.recurrenceScope==='future'?'Esta e as próximas ocorrências foram atualizadas.':'Lançamento atualizado.');}
  function remove(entry:EntryInput){
    if(entry.recurringId&&entry.occurrenceMonth||isLegacyRecurringExpense(data,entry)){setDeleting(entry);return;}
    if(!window.confirm(`Excluir “${entry.title}”? O lançamento e seu efeito no saldo serão removidos.`)) return;
    try { onChange(removeEntry(data,entry.id)); setFeedback('Lançamento excluído.'); }
    catch(err){ setFeedback(err instanceof Error ? err.message : 'Não foi possível excluir.'); }
  }
  function confirmRemove(scope:'one'|'future'){
    if(!deleting)return;
    try { onChange(removeEntry(data,deleting.id,scope));setFeedback(scope==='future'?'Esta e as próximas ocorrências foram excluídas.':'A ocorrência deste mês foi excluída.');setDeleting(null); }
    catch(err){setFeedback(err instanceof Error?err.message:'Não foi possível excluir.');setDeleting(null);}
  }
  return <div className={'entries-screen'+(focused?' pending-entries':'')}><div className="finance-section-title"><div>{focused&&<button type="button" className="capture pending-back" onClick={onBackToSummary}><ArrowLeft size={16}/>Voltar ao resumo</button>}<h2>{focused?focusStatus==='pendente'?focusType==='despesa'?'Contas a pagar':'Contas a receber':focusType==='despesa'?'Despesas pagas':'Receitas recebidas':reviewMode?'Conferir lançamentos do mês':'Lançamentos'}</h2><p className="finance-scope">{focused?`${focusStatus==='pendente'?'Pendências':'Lançamentos realizados'} que compõem o resumo de ${month} · ${accountFilter==='todas'?'todas as contas':data.accounts.find(account=>account.id===accountFilter)?.name} · ${currency}.${focusStatus==='pendente'?' Marque como pago ou recebido para atualizar os saldos.':''}`:reviewMode?'Revise categorias e situações do período. Edite cada item ou marque contas como pagas e receitas como recebidas.':'Receitas, despesas, transferências e compras no cartão.'}</p></div>{!focused&&!reviewMode&&<button className="primary" disabled={!data.accounts.length&&!data.cards.some(c=>c.active)&&!data.cards.some(c=>c.active)} onClick={()=>setEditing(null)}><Plus size={18}/>Novo lançamento</button>}</div>
    {reviewMode&&<section className="finance-review-summary" aria-label={`Resumo de revisão de ${month}`}><label>Mês<input type="month" aria-label="Mês a revisar" value={month} onChange={event=>{if(event.target.value)onMonthChange(event.target.value);}}/></label><button type="button" aria-pressed={reviewFilter==='all'} onClick={()=>setReviewFilter('all')}><b>{reviewable.length}</b><span>Lançamentos</span></button><button type="button" aria-pressed={reviewFilter==='uncategorized'} onClick={()=>{if(uncategorizedEntries===0&&uncategorizedCardCharges.length>0){onOpenCards(true);return;}setReviewFilter(reviewFilter==='uncategorized'?'all':'uncategorized');}}><b>{needsCategory}</b><span>Sem categoria ou “Outros”</span></button><button type="button" aria-pressed={reviewFilter==='pending'} onClick={()=>setReviewFilter(reviewFilter==='pending'?'all':'pending')}><b>{pendingCount}</b><span>Pendentes</span></button><button type="button" aria-pressed={reviewFilter==='duplicates'} onClick={()=>setReviewFilter(reviewFilter==='duplicates'?'all':'duplicates')} title="Mesmo texto, conta e valor no mesmo dia ou em dias consecutivos"><b>{duplicateCount}</b><span>Possíveis duplicatas</span></button><button type="button" aria-pressed={reviewFilter==='dateReview'} onClick={()=>setReviewFilter(reviewFilter==='dateReview'?'all':'dateReview')} title="Lançamentos marcados como pagos/recebidos com data futura"><b>{futurePaidCount}</b><span>Pago com data futura</span></button>{uncategorizedCardCharges.length>0&&<button type="button" className="finance-review-card-link" onClick={()=>onOpenCards(true)}>Revisar também {uncategorizedCardCharges.length} compra(s) no cartão</button>}</section>}
    {focused&&<div className="pending-entry-switch" role="group" aria-label={focusStatus==='pendente'?'Tipo de pendência':'Tipo de lançamento realizado'}><button type="button" aria-pressed={focusType==='despesa'} onClick={()=>setFocusType('despesa')}>{focusStatus==='pendente'?'A pagar':'Pago'}</button><button type="button" aria-pressed={focusType==='receita'} onClick={()=>setFocusType('receita')}>{focusStatus==='pendente'?'A receber':'Recebido'}</button></div>}
    {!data.accounts.length&&!data.cards.some(c=>c.active)&&<p className="finance-empty">Cadastre uma conta ou cartão para começar seus lançamentos.</p>}
    <div className="entries-filters">{!focused&&!reviewMode&&<><label>Mês<input type="month" aria-label="Mês dos lançamentos" value={month} onChange={e=>{if(e.target.value)onMonthChange(e.target.value);}}/></label><label>Tipo<select aria-label="Tipo de lançamento" value={filter} onChange={e=>setFilter(e.target.value)}><option value="todos">Todos</option><option value="despesa">Despesas</option><option value="receita">Receitas</option><option value="transferencia">Transferências</option></select></label><label>Situação<select aria-label="Situação dos lançamentos" value={status} onChange={e=>setStatus(e.target.value)}><option value="todos">Todas</option><option value="pendente">Pendentes</option><option value="pago">Realizados</option></select></label></>}<label className="finance-search"><Search size={17}/><input aria-label="Buscar lançamentos" placeholder="Buscar descrição ou categoria" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
    <p role="status" className="entry-feedback">{feedback}</p>
    <section className="panel finance-ledger" aria-label="Lista de lançamentos"><div className="finance-section-title"><h2>Seu registro do mês</h2><span>{filtered.length} lançamentos</span></div>{filtered.slice(0,100).map(e=>{
      const account=data.accounts.find(a=>a.id===e.accountId),target=data.accounts.find(a=>a.id===e.toId);
      return <article className="entry-row" key={e.id}><div className="finance-description"><h3>{e.title}</h3><p>{e.date.split('-').reverse().join('/')} · {e.type==='transferencia'?`${account?.name} → ${target?.name}`:`${e.category} · ${account?.name}`}</p><span className="installment-label">{e.type==='transferencia'?'Transferência':e.type==='receita'?'Receita':'Despesa'} · {e.status==='pendente'?'Pendente':e.type==='receita'?'Recebido':e.type==='transferencia'?'Transferido':'Pago'}{e.type==='despesa'&&(e.recurringId||isLegacyRecurringExpense(data,e))?' · Recorrente mensal':''}</span></div><strong>{e.type==='transferencia'?<ArrowRightLeft size={16}/>:e.type==='receita'?'+':'−'} {money(e.cents,account?.currency||'BRL')}</strong><div className="entry-actions"><button className="capture" aria-label={`Editar ${e.title}`} onClick={()=>setEditing(e)}><Pencil size={16}/>Editar</button>{e.status==='pendente'&&<button className="capture" aria-label={`Confirmar ${e.title}`} onClick={()=>{try{save({...e,status:'pago'});}catch(err){setFeedback(err instanceof Error?err.message:'Não foi possível atualizar.');}}}><Check size={16}/>{e.type==='receita'?'Receber':e.type==='transferencia'?'Transferir':'Pagar'}</button>}<button className="capture entry-delete" aria-label={`Excluir ${e.title}`} onClick={()=>remove(e)}><Trash2 size={16}/>Excluir</button></div></article>;
    })}{!filtered.length&&<p className="finance-empty">Nenhum lançamento com esses filtros. Crie um lançamento ou escolha outro período.</p>}{filtered.length>100&&<p>Mostrando os primeiros 100. Use os filtros para encontrar os demais.</p>}</section>
    {editing!==undefined&&<EntryForm data={data} entry={editing} month={month} onClose={()=>setEditing(undefined)} onSave={save} onSaveCard={value=>{onChange(saveCardPurchase(data,value));setEditing(undefined);onMonthChange(value.month);onOpenCards();}}/>}
    {deleting&&<dialog ref={deleteDialogRef} className="modal entry-delete-dialog" aria-labelledby="entry-delete-title" onCancel={()=>setDeleting(null)}><h2 id="entry-delete-title">Excluir despesa recorrente</h2><p>“{deleting.title}” · {deleting.date.split('-').reverse().join('/')}</p>{!deleting.recurringId&&<p>Encontrei {legacyExpenseSeries(data,deleting).length} lançamentos em meses diferentes com a mesma descrição, conta e categoria.</p>}<p>Escolha quais ocorrências deseja remover:</p><div className="modal-actions"><button type="button" className="capture" onClick={()=>setDeleting(null)}>Cancelar</button><button type="button" className="capture" onClick={()=>confirmRemove('one')}>Somente este mês</button><button type="button" className="primary" onClick={()=>confirmRemove('future')}>Este e os próximos</button></div></dialog>}
  </div>;
}
