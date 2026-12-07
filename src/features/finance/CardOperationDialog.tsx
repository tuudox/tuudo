import {useEffect,useRef,useState} from 'react';
import {type CardCharge,type FinanceData} from './finance-data';
import {cardTargets,deleteCardCharge,editCardCharge,refundCardCharge,suggestInvoiceMonth,type CardScope} from './card-actions';
import {maskAmount,readAmount} from './entry-actions';
import { MoneyValue } from './MoneyValue';
export type CardOperation='edit'|'delete'|'refund';
export function CardOperationDialog({data,charge,operation,onSave,onClose}:{data:FinanceData;charge:CardCharge;operation:CardOperation;onSave:(d:FinanceData)=>void;onClose:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const [scope,setScope]=useState<CardScope>('one');
  const [error,setError]=useState('');
  const remaining=charge.cents+data.charges.filter(c=>c.refundOf===charge.id).reduce((n,c)=>n+c.cents,0);
  const normalizeCategory=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
  const matchingCharge=data.charges.find(item=>item.id!==charge.id&&(charge.purchaseId?item.purchaseId===charge.purchaseId:normalizeCategory(item.title)===normalizeCategory(charge.title))&&item.category.trim()&&normalizeCategory(item.category)!=='sem categoria');
  const initialCategory=charge.category.trim()&&normalizeCategory(charge.category)!=='sem categoria'?charge.category:matchingCharge?.category||charge.category||'';
  const [category,setCategory]=useState(initialCategory);
  const [customCategory,setCustomCategory]=useState(false);
  const categoryOptions=[...new Set([...data.movements.map(item=>item.category),...data.charges.map(item=>item.category),'Alimentação','Moradia','Trabalho','Saúde','Transporte','Lazer','Outros'].map(item=>item.trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const [amount,setAmount]=useState(maskAmount(String(operation==='refund'?Math.max(0,remaining):Math.abs(charge.cents))));
  const [today]=useState(()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()));
  useEffect(()=>{const d=ref.current;d?.showModal();return()=>d?.close();},[]);
  const targets=cardTargets(data,charge,scope);
  return <dialog ref={ref} className="modal entry-modal" aria-labelledby="card-operation-title" onCancel={onClose}><form onSubmit={e=>{
    e.preventDefault();setError('');const form=new FormData(e.currentTarget);
    try{
      const next=operation==='delete'?deleteCardCharge(data,charge.id,scope):operation==='refund'?refundCardCharge(data,charge.id,readAmount(amount),String(form.get('month')),String(form.get('date')),crypto.randomUUID()):editCardCharge(data,charge.id,scope,{title:String(form.get('title')),category:category.trim(),cents:readAmount(amount),date:String(form.get('date')||charge.date),month:String(form.get('month')||charge.month)});
      onSave(next);onClose();
    }catch(err){setError(err instanceof Error?err.message:'Não foi possível concluir. Confira os campos.');}
  }}><h2 id="card-operation-title">{operation==='edit'?'Editar compra ou parcela':operation==='delete'?'Excluir lançamento do cartão':'Registrar estorno'}</h2><p className="entry-notice">{charge.title} · {charge.month} · <MoneyValue cents={charge.cents} /></p><p className="entry-notice">A alteração atualiza o registro no TUUDO. A compra original no banco ou na loja não é modificada.</p>
    {operation!=='refund'&&(charge.purchaseId||charge.recurringId)&&<label>Aplicar a<select aria-label="Aplicar a" value={scope} onChange={e=>setScope(e.target.value as CardScope)}><option value="one">Somente este lançamento</option><option value="future">Este e os próximos da mesma {charge.recurringId?'recorrência':'compra'}</option>{charge.purchaseId&&!charge.recurringId&&<option value="purchase">Toda esta compra, inclusive parcelas anteriores</option>}</select></label>}
    {operation==='delete'?<p className="form-error">Confirme a exclusão de {targets.length} {targets.length===1?'lançamento':'lançamentos'}{charge.recurringId&&scope!=='one'?' e o encerramento da recorrência a partir desta fatura':''}. Estornos vinculados aos registros excluídos também serão removidos.</p>:<>
      {operation==='edit'&&<label>Descrição<input name="title" required maxLength={160} defaultValue={charge.title}/></label>}
      <label>{operation==='refund'?'Valor do estorno':'Valor por lançamento'}<input aria-label={operation==='refund'?'Valor do estorno':'Valor por lançamento'} inputMode="numeric" required value={amount} onChange={e=>{try{setAmount(maskAmount(e.target.value));setError('');}catch{setError('O valor excede o limite permitido.');}}}/></label>
      {operation==='refund'&&<p className="finance-scope">Até <MoneyValue cents={Math.max(0,remaining)} /> ainda pode ser estornado deste lançamento. Para compra parcelada, esta ação corresponde apenas à parcela escolhida.</p>}
      {operation==='edit'&&<><label>Categoria<select aria-label="Categoria da compra" value={customCategory?'__custom__':category} onChange={e=>{const value=e.target.value;if(value==='__custom__'){setCustomCategory(true);setCategory('');}else{setCustomCategory(false);setCategory(value);}}}><option value="">Escolha uma categoria</option>{categoryOptions.map(item=><option key={item} value={item}>{item}</option>)}<option value="__custom__">Outra categoria…</option></select>{customCategory&&<input autoFocus aria-label="Nome da outra categoria" name="category" maxLength={100} value={category} onChange={e=>setCategory(e.target.value)} placeholder="Digite o nome da outra categoria"/>}{!customCategory&&<input type="hidden" name="category" value={category}/>}</label><p className="finance-scope">A categoria salva nesta compra já vem selecionada. Escolha uma categoria na lista ou use “Outra categoria” para digitar. O valor é de cada lançamento selecionado, não o total da compra. {targets.length} {targets.length===1?'registro será':'registros serão'} alterados. O número de parcelas será preservado.</p></>}
      <div className="entry-form-grid"><label>{operation==='refund'?'Data do estorno':'Data da compra'}<input type="date" name="date" required defaultValue={operation==='refund'?today:charge.date} disabled={scope!=='one'}/></label><label>{operation==='refund'?'Fatura do crédito':'Fatura do lançamento'}<input type="month" name="month" required defaultValue={operation==='refund'?suggestInvoiceMonth(data,charge.cardId,today):charge.month} disabled={scope!=='one'}/></label></div>
      {operation==='refund'&&<p className="finance-scope">Será criado um crédito separado nesta fatura. A compra original será mantida; não há reembolso bancário automático.</p>}
    </>}
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="modal-actions"><button type="button" className="capture" onClick={onClose}>Cancelar</button><button type="submit" className="primary">{operation==='delete'?'Confirmar exclusão':operation==='refund'?'Registrar crédito':'Salvar alterações'}</button></div>
  </form></dialog>;
}
