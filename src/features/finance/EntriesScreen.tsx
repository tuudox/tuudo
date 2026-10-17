import {useEffect,useRef,useState} from 'react';
import {ArrowRightLeft,Check,Pencil,Plus,Search} from 'lucide-react';
import {money,type FinanceData} from './finance-data';
import {readAmount,saveEntry,type EntryInput} from './entry-actions';

function EntryForm({data,entry,month,onClose,onSave}:{data:FinanceData;entry:EntryInput|null;month:string;onClose:()=>void;onSave:(value:EntryInput)=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  const [type,setType]=useState<EntryInput['type']>(entry?.type||'despesa');
  const [error,setError]=useState('');
  useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>dialog?.close();},[]);
  const categories=[...new Set([...data.movements.map(m=>m.category),'Alimentação','Moradia','Trabalho','Saúde','Transporte','Lazer'])].sort();
  return <dialog className="modal entry-modal" ref={ref} aria-labelledby="entry-title" onCancel={onClose}><form onSubmit={e=>{
    e.preventDefault();setError('');
    const form=new FormData(e.currentTarget);
    try{onSave({id:entry?.id||crypto.randomUUID(),type,title:String(form.get('title')||''),date:String(form.get('date')),cents:readAmount(String(form.get('amount'))),accountId:String(form.get('accountId')),toId:String(form.get('toId')||''),category:String(form.get('category')||''),status:form.get('status')==='pago'?'pago':'pendente'});}catch(err){setError(err instanceof Error?err.message:'Não foi possível salvar. Revise os campos.');}
  }}><h2 id="entry-title">{entry?'Editar lançamento':'Novo lançamento'}</h2><p className="entry-notice">Alteração de teste nesta sessão. Não modifica seu backup nem é salva na conta.</p>
    <label>Tipo<select aria-label="Tipo" name="type" value={type} onChange={e=>setType(e.target.value as EntryInput['type'])}><option value="despesa">Despesa</option><option value="receita">Receita</option><option value="transferencia">Transferência</option></select></label>
    <label>Descrição<input autoFocus name="title" required maxLength={160} defaultValue={entry?.title} placeholder="Ex.: compra no mercado"/></label>
    <div className="entry-form-grid"><label>Valor<input name="amount" inputMode="decimal" required defaultValue={entry?(entry.cents/100).toFixed(2).replace('.',','):''} placeholder="0,00"/></label><label>Data<input name="date" type="date" required defaultValue={entry?.date||`${month}-17`}/></label></div>
    <label>{type==='transferencia'?'Conta de origem':'Conta'}<select aria-label={type === 'transferencia' ? 'Conta de origem' : 'Conta'} name="accountId" defaultValue={entry?.accountId||data.accounts[0]?.id} required>{data.accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</select></label>
    {type==='transferencia'?<label>Conta de destino<select aria-label="Conta de destino" name="toId" required defaultValue={entry?.toId||''}><option value="">Escolha a conta de destino</option>{data.accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</select></label>:<label>Categoria<input name="category" list="entry-categories" defaultValue={entry?.category||''} maxLength={100} placeholder="Escolha ou digite uma categoria"/><datalist id="entry-categories">{categories.map(c=><option key={c} value={c}/>)}</datalist></label>}
    <label>Situação<select aria-label="Situação" name="status" defaultValue={entry?.status||'pendente'}><option value="pendente">Pendente</option><option value="pago">{type==='receita'?'Recebido':type==='transferencia'?'Transferido':'Pago'}</option></select></label>
    <p className="finance-scope">O valor usa a moeda da conta. Transferências exigem contas diferentes da mesma moeda e não contam como receita ou despesa.</p>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="modal-actions"><button type="button" className="capture" onClick={onClose}>Cancelar</button><button type="submit" className="primary">Salvar teste</button></div>
  </form></dialog>;
}
export function EntriesScreen({data,month,onMonthChange,onChange}:{data:FinanceData;month:string;onMonthChange:(m:string)=>void;onChange:(d:FinanceData)=>void}) {
  const [editing,setEditing]=useState<EntryInput|null|undefined>(undefined);
  const [query,setQuery]=useState(''),[filter,setFilter]=useState('todos'),[status,setStatus]=useState('todos');
  const [feedback,setFeedback]=useState('');
  const entries:EntryInput[]=[...data.movements.map(m=>({...m,toId:''})),...data.transfers.map(t=>({id:t.id,type:'transferencia' as const,title:t.title,date:t.date,cents:t.cents,accountId:t.fromId,toId:t.toId,category:'Transferência',status:t.status}))];
  const filtered=entries.filter(e=>e.date.startsWith(month)&&(filter==='todos'||e.type===filter)&&(status==='todos'||e.status===status)&&`${e.title} ${e.category}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
  function save(value:EntryInput){const next=saveEntry(data,value);onChange(next);setEditing(undefined);setFeedback('Lançamento atualizado nesta sessão. Abra Resumo e contas para conferir os saldos de teste.');}
  return <div className="entries-screen"><div className="finance-section-title"><div><h2>Lançamentos</h2><p className="entry-notice">Teste receitas, despesas e transferências. As alterações são descartadas ao sair ou recarregar.</p></div><button className="primary" disabled={!data.accounts.length} onClick={()=>setEditing(null)}><Plus size={18}/>Novo lançamento</button></div>
    {!data.accounts.length&&<p className="finance-empty">Abra um backup com contas para criar lançamentos.</p>}
    <div className="entries-filters"><label>Mês<input type="month" aria-label="Mês dos lançamentos" value={month} onChange={e=>{if(e.target.value)onMonthChange(e.target.value);}}/></label><label>Tipo<select aria-label="Tipo de lançamento" value={filter} onChange={e=>setFilter(e.target.value)}><option value="todos">Todos</option><option value="despesa">Despesas</option><option value="receita">Receitas</option><option value="transferencia">Transferências</option></select></label><label>Situação<select aria-label="Situação dos lançamentos" value={status} onChange={e=>setStatus(e.target.value)}><option value="todos">Todas</option><option value="pendente">Pendentes</option><option value="pago">Realizados</option></select></label><label className="finance-search"><Search size={17}/><input aria-label="Buscar lançamentos" placeholder="Buscar descrição ou categoria" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
    <p role="status" className="entry-feedback">{feedback}</p>
    <section className="panel finance-ledger" aria-label="Lista de lançamentos"><div className="finance-section-title"><h2>Seu registro do mês</h2><span>{filtered.length} lançamentos</span></div>{filtered.slice(0,100).map(e=>{
      const account=data.accounts.find(a=>a.id===e.accountId),target=data.accounts.find(a=>a.id===e.toId);
      return <article className="entry-row" key={e.id}><div className="finance-description"><h3>{e.title}</h3><p>{e.date.split('-').reverse().join('/')} · {e.type==='transferencia'?`${account?.name} → ${target?.name}`:`${e.category} · ${account?.name}`}</p><span className="installment-label">{e.type==='transferencia'?'Transferência':e.type==='receita'?'Receita':'Despesa'} · {e.status==='pendente'?'Pendente':e.type==='receita'?'Recebido':e.type==='transferencia'?'Transferido':'Pago'}</span></div><strong>{e.type==='transferencia'?<ArrowRightLeft size={16}/>:e.type==='receita'?'+':'−'} {money(e.cents,account?.currency||'BRL')}</strong><div className="entry-actions"><button className="capture" aria-label={`Editar ${e.title}`} onClick={()=>setEditing(e)}><Pencil size={16}/>Editar</button>{e.status==='pendente'&&<button className="capture" aria-label={`Confirmar ${e.title}`} onClick={()=>{try{save({...e,status:'pago'});}catch(err){setFeedback(err instanceof Error?err.message:'Não foi possível atualizar.');}}}><Check size={16}/>{e.type==='receita'?'Receber':e.type==='transferencia'?'Transferir':'Pagar'}</button>}</div></article>;
    })}{!filtered.length&&<p className="finance-empty">Nenhum lançamento com esses filtros. Crie um lançamento ou escolha outro período.</p>}{filtered.length>100&&<p>Mostrando os primeiros 100. Use os filtros para encontrar os demais.</p>}</section>
    {editing!==undefined&&<EntryForm data={data} entry={editing} month={month} onClose={()=>setEditing(undefined)} onSave={save}/>}</div>;
}

