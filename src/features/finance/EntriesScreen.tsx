import {useEffect,useRef,useState} from 'react';
import {ArrowRightLeft,Check, Pencil, Plus, Search, Trash2} from 'lucide-react';
import {money,type FinanceData} from './finance-data';
import {suggestInvoiceMonth} from './card-actions';
import {readAmount,saveEntry,saveCardPurchase,removeEntry,maskAmount,type EntryInput,type CardPurchaseInput} from './entry-actions';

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
  const suggestedInvoice=suggestInvoiceMonth(data,cardId,date);
  const invoiceMonth=invoiceOverride||suggestedInvoice;
  useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>dialog?.close();},[]);
  const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
  const history=type==='cartao'?data.charges.filter(c=>c.cents>0&&!c.refundOf):type==='transferencia'?[]:data.movements.filter(m=>m.type===type);
  const seen=new Set<string>();
  const suggestions=history.toSorted((a,b)=>(b.recordedAt||b.date).localeCompare(a.recordedAt||a.date)).filter(m=>{const key=normalize(m.title)+'|'+m.category;if(seen.has(key))return false;seen.add(key);return title.trim().length>=2&&normalize(m.title).includes(normalize(title));}).slice(0,6);
  const categories=[...new Set([...data.movements.map(m=>m.category),...data.charges.map(c=>c.category),'Alimentação','Moradia','Trabalho','Saúde','Transporte','Lazer'])].sort();
  return <dialog className="modal entry-modal" ref={ref} aria-labelledby="entry-title" onCancel={onClose}><form onSubmit={e=>{
    e.preventDefault();setError('');
    const form=new FormData(e.currentTarget);
    try{
      if(type==='cartao') {onSaveCard({id:crypto.randomUUID(),cardId:String(form.get('cardId')||''),title,category,date:String(form.get('date')),month:String(form.get('invoiceMonth')),cents:readAmount(amount),installments:recurring?1:Number(form.get('installments')),amountMode,recurring});return;}
      onSave({id:entry?.id||crypto.randomUUID(),type,title,date:String(form.get('date')),cents:readAmount(amount),accountId:String(form.get('accountId')),toId:String(form.get('toId')||''),category,status:form.get('status')==='pago'?'pago':'pendente'});
    }catch(err){setError(err instanceof Error?err.message:'Não foi possível salvar. Revise os campos.');}
  }}><h2 id="entry-title">{entry?'Editar lançamento':'Novo lançamento'}</h2>
    <label>Tipo<select aria-label="Tipo" name="type" value={type} onChange={e=>{setType(e.target.value as EntryInput['type']|'cartao');setSuggesting(false);}}><option value="despesa">Despesa</option><option value="receita">Receita</option><option value="transferencia">Transferência</option>{!entry&&<option value="cartao">Compra no cartão</option>}</select></label>
    <label>Descrição<input autoFocus name="title" required maxLength={160} value={title} autoComplete="off" onChange={e=>{setTitle(e.target.value);setSuggesting(true);}} placeholder="Ex.: compra no mercado"/></label>
    {suggesting&&suggestions.length>0&&<ul className="entry-suggestions" aria-label="Descrições anteriores">{suggestions.map(m=><li key={m.title+'|'+m.category}><button type="button" onClick={()=>{setTitle(m.title);setCategory(m.category);setAmount(maskAmount(String(Math.abs(m.cents))));if('accountId' in m)setAccountId(m.accountId);if('cardId' in m){setCardId(m.cardId);setAmountMode('installment');setInvoiceOverride('');}setSuggesting(false);}}><b>{m.title}</b><span>{m.category}</span></button></li>)}</ul>}
    <div className="entry-form-grid"><label>{type==='cartao'?(recurring?'Valor mensal':amountMode==='installment'?'Valor da parcela':'Valor total da compra'):'Valor'}<input aria-label={type==='cartao'?(recurring?'Valor mensal':amountMode==='installment'?'Valor da parcela':'Valor total da compra'):'Valor'} name="amount" inputMode="numeric" required value={amount} onChange={e=>{try{setAmount(maskAmount(e.target.value));setError('');}catch(err){setError(err instanceof Error?err.message:'Valor inválido.');}}} placeholder="0,00"/></label><label>Data<input name="date" type="date" required value={date} onChange={e=>{setDate(e.target.value);setInvoiceOverride('');}}/></label></div>
    {type==='cartao'?<><label>Cartão<select aria-label="Cartão da compra" name="cardId" required value={cardId} onChange={e=>{setCardId(e.target.value);setInvoiceOverride('');}}><option value="">Escolha o cartão</option>{data.cards.filter(c=>c.active).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Forma de cobrança<select aria-label="Forma de cobrança" value={recurring?'recurring':'purchase'} onChange={e=>setRecurring(e.target.value==='recurring')}><option value="purchase">Compra única ou parcelada</option><option value="recurring">Mensal recorrente, sem parcelas</option></select></label>{!recurring&&<label>O valor informado é<select aria-label="O valor informado é" value={amountMode} onChange={e=>setAmountMode(e.target.value as 'total'|'installment')}><option value="total">Total da compra</option><option value="installment">Valor de cada parcela</option></select></label>}<div className="entry-form-grid"><label>Primeira fatura<input aria-label="Primeira fatura" type="month" name="invoiceMonth" required min={suggestedInvoice} value={invoiceMonth} onChange={e=>setInvoiceOverride(e.target.value)}/></label>{!recurring&&<label>Parcelas<input aria-label="Parcelas" type="number" name="installments" min={1} max={120} required defaultValue={1}/></label>}</div><p className="finance-scope">Sugestão pelo fechamento e vencimento cadastrados e pelos registros pagos do cartão. Confira a fatura antes de salvar.</p></>:<label>{type==='transferencia'?'Conta de origem':'Conta'}<select aria-label={type==='transferencia'?'Conta de origem':'Conta'} name="accountId" value={accountId} onChange={e=>setAccountId(e.target.value)} required>{data.accounts.filter(a=>!a.archived||a.id===entry?.accountId||a.id===entry?.toId).map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</select></label>}
    {type==='transferencia'?<label>Conta de destino<select aria-label="Conta de destino" name="toId" required defaultValue={entry?.toId||''}><option value="">Escolha a conta de destino</option>{data.accounts.filter(a=>!a.archived||a.id===entry?.accountId||a.id===entry?.toId).map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</select></label>:<label>Categoria<input name="category" list="entry-categories" value={category} onChange={e=>setCategory(e.target.value)} maxLength={100} placeholder="Escolha ou digite uma categoria"/><datalist id="entry-categories">{categories.map(c=><option key={c} value={c}/>)}</datalist></label>}
    {type!=='cartao'&&<label>Situação<select aria-label="Situação" name="status" defaultValue={entry?.status||'pendente'}><option value="pendente">Pendente</option><option value="pago">{type==='receita'?'Recebido':type==='transferencia'?'Transferido':'Pago'}</option></select></label>}
    <p className="finance-scope">{type==='cartao'?'Compra em reais, registrada em aberto. Na compra parcelada, escolha se o valor é total ou por parcela. Recorrências são cobranças mensais independentes, previstas inicialmente por 12 meses e ampliadas ao consultar meses futuros. Não há cobrança bancária automática.':'Digite só números; os dois últimos são os centavos. O valor usa a moeda da conta. Transferências exigem contas diferentes da mesma moeda.'}</p>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="modal-actions"><button type="button" className="capture" onClick={onClose}>Cancelar</button><button type="submit" className="primary">Salvar lançamento</button></div>
  </form></dialog>;
}
export function EntriesScreen({data,month,onMonthChange,onChange,onOpenCards}:{data:FinanceData;month:string;onMonthChange:(m:string)=>void;onChange:(d:FinanceData)=>void;onOpenCards:()=>void}) {
  const [editing,setEditing]=useState<EntryInput|null|undefined>(undefined);
  const [query,setQuery]=useState(''),[filter,setFilter]=useState('todos'),[status,setStatus]=useState('todos');
  const [feedback,setFeedback]=useState('');
  const entries:EntryInput[]=[...data.movements.map(m=>({...m,toId:''})),...data.transfers.map(t=>({id:t.id,type:'transferencia' as const,title:t.title,date:t.date,cents:t.cents,accountId:t.fromId,toId:t.toId,category:'Transferência',status:t.status}))];
  const filtered=entries.filter(e=>e.date.startsWith(month)&&(filter==='todos'||e.type===filter)&&(status==='todos'||e.status===status)&&`${e.title} ${e.category}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
  function save(value:EntryInput){const next=saveEntry(data,value);onChange(next);setEditing(undefined);setFeedback('Lançamento atualizado.');}
  function remove(entry:EntryInput){
    if(!window.confirm(`Excluir “${entry.title}”? O lançamento e seu efeito no saldo serão removidos.`)) return;
    try { onChange(removeEntry(data,entry.id)); setFeedback('Lançamento excluído.'); }
    catch(err){ setFeedback(err instanceof Error ? err.message : 'Não foi possível excluir.'); }
  }
  return <div className="entries-screen"><div className="finance-section-title"><div><h2>Lançamentos</h2><p className="finance-scope">Receitas, despesas, transferências e compras no cartão.</p></div><button className="primary" disabled={!data.accounts.length&&!data.cards.some(c=>c.active)&&!data.cards.some(c=>c.active)} onClick={()=>setEditing(null)}><Plus size={18}/>Novo lançamento</button></div>
    {!data.accounts.length&&!data.cards.some(c=>c.active)&&<p className="finance-empty">Cadastre uma conta ou cartão para começar seus lançamentos.</p>}
    <div className="entries-filters"><label>Mês<input type="month" aria-label="Mês dos lançamentos" value={month} onChange={e=>{if(e.target.value)onMonthChange(e.target.value);}}/></label><label>Tipo<select aria-label="Tipo de lançamento" value={filter} onChange={e=>setFilter(e.target.value)}><option value="todos">Todos</option><option value="despesa">Despesas</option><option value="receita">Receitas</option><option value="transferencia">Transferências</option></select></label><label>Situação<select aria-label="Situação dos lançamentos" value={status} onChange={e=>setStatus(e.target.value)}><option value="todos">Todas</option><option value="pendente">Pendentes</option><option value="pago">Realizados</option></select></label><label className="finance-search"><Search size={17}/><input aria-label="Buscar lançamentos" placeholder="Buscar descrição ou categoria" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
    <p role="status" className="entry-feedback">{feedback}</p>
    <section className="panel finance-ledger" aria-label="Lista de lançamentos"><div className="finance-section-title"><h2>Seu registro do mês</h2><span>{filtered.length} lançamentos</span></div>{filtered.slice(0,100).map(e=>{
      const account=data.accounts.find(a=>a.id===e.accountId),target=data.accounts.find(a=>a.id===e.toId);
      return <article className="entry-row" key={e.id}><div className="finance-description"><h3>{e.title}</h3><p>{e.date.split('-').reverse().join('/')} · {e.type==='transferencia'?`${account?.name} → ${target?.name}`:`${e.category} · ${account?.name}`}</p><span className="installment-label">{e.type==='transferencia'?'Transferência':e.type==='receita'?'Receita':'Despesa'} · {e.status==='pendente'?'Pendente':e.type==='receita'?'Recebido':e.type==='transferencia'?'Transferido':'Pago'}</span></div><strong>{e.type==='transferencia'?<ArrowRightLeft size={16}/>:e.type==='receita'?'+':'−'} {money(e.cents,account?.currency||'BRL')}</strong><div className="entry-actions"><button className="capture" aria-label={`Editar ${e.title}`} onClick={()=>setEditing(e)}><Pencil size={16}/>Editar</button>{e.status==='pendente'&&<button className="capture" aria-label={`Confirmar ${e.title}`} onClick={()=>{try{save({...e,status:'pago'});}catch(err){setFeedback(err instanceof Error?err.message:'Não foi possível atualizar.');}}}><Check size={16}/>{e.type==='receita'?'Receber':e.type==='transferencia'?'Transferir':'Pagar'}</button>}<button className="capture entry-delete" aria-label={`Excluir ${e.title}`} onClick={()=>remove(e)}><Trash2 size={16}/>Excluir</button></div></article>;
    })}{!filtered.length&&<p className="finance-empty">Nenhum lançamento com esses filtros. Crie um lançamento ou escolha outro período.</p>}{filtered.length>100&&<p>Mostrando os primeiros 100. Use os filtros para encontrar os demais.</p>}</section>
    {editing!==undefined&&<EntryForm data={data} entry={editing} month={month} onClose={()=>setEditing(undefined)} onSave={save} onSaveCard={value=>{onChange(saveCardPurchase(data,value));setEditing(undefined);onMonthChange(value.month);onOpenCards();}}/>}</div>;
}
