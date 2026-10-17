import {useEffect,useRef,useState} from 'react';
import {money,type CardCharge,type FinanceData} from './finance-data';
import {cardTargets,deleteCardCharge,editCardCharge,refundCardCharge,suggestInvoiceMonth,type CardScope} from './card-actions';
import {maskAmount,readAmount} from './entry-actions';
export type CardOperation='edit'|'delete'|'refund';
export function CardOperationDialog({data,charge,operation,onSave,onClose}:{data:FinanceData;charge:CardCharge;operation:CardOperation;onSave:(d:FinanceData)=>void;onClose:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const [scope,setScope]=useState<CardScope>('one');
  const [error,setError]=useState('');
  const remaining=charge.cents+data.charges.filter(c=>c.refundOf===charge.id).reduce((n,c)=>n+c.cents,0);
  const [amount,setAmount]=useState(maskAmount(String(operation==='refund'?Math.max(0,remaining):Math.abs(charge.cents))));
  const [today]=useState(()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()));
  useEffect(()=>{const d=ref.current;d?.showModal();return()=>d?.close();},[]);
  const targets=cardTargets(data,charge,scope);
  return <dialog ref={ref} className="modal entry-modal" aria-labelledby="card-operation-title" onCancel={onClose}><form onSubmit={e=>{
    e.preventDefault();setError('');const form=new FormData(e.currentTarget);
    try{
      const next=operation==='delete'?deleteCardCharge(data,charge.id,scope):operation==='refund'?refundCardCharge(data,charge.id,readAmount(amount),String(form.get('month')),String(form.get('date')),crypto.randomUUID()):editCardCharge(data,charge.id,scope,{title:String(form.get('title')),category:String(form.get('category')||''),cents:readAmount(amount),date:String(form.get('date')||charge.date),month:String(form.get('month')||charge.month)});
      onSave(next);onClose();
    }catch(err){setError(err instanceof Error?err.message:'Não foi possível concluir. Confira os campos.');}
  }}><h2 id="card-operation-title">{operation==='edit'?'Editar compra ou parcela':operation==='delete'?'Excluir lançamento do cartão':'Registrar estorno'}</h2><p className="entry-notice">{charge.title} · {charge.month} · {money(charge.cents)}</p><p className="entry-notice">Alteração somente nesta sessão de teste. Não altera o banco, a loja nem o arquivo original.</p>
    {operation!=='refund'&&(charge.purchaseId||charge.recurringId)&&<label>Aplicar a<select aria-label="Aplicar a" value={scope} onChange={e=>setScope(e.target.value as CardScope)}><option value="one">Somente este lançamento</option><option value="future">Este e os próximos da mesma {charge.recurringId?'recorrência':'compra'}</option>{charge.purchaseId&&!charge.recurringId&&<option value="purchase">Toda esta compra, inclusive parcelas anteriores</option>}</select></label>}
    {operation==='delete'?<p className="form-error">Confirme a exclusão de {targets.length} lançamento(s){charge.recurringId&&scope!=='one'?' e o encerramento da recorrência a partir desta fatura':''}. Estornos vinculados aos registros excluídos também serão removidos desta sessão. Reabra o backup original para recomeçar.</p>:<>
      {operation==='edit'&&<label>Descrição<input name="title" required maxLength={160} defaultValue={charge.title}/></label>}
      <label>{operation==='refund'?'Valor do estorno':'Valor por lançamento'}<input aria-label={operation==='refund'?'Valor do estorno':'Valor por lançamento'} inputMode="numeric" required value={amount} onChange={e=>{try{setAmount(maskAmount(e.target.value));setError('');}catch{setError('O valor excede o limite permitido.');}}}/></label>
      {operation==='refund'&&<p className="finance-scope">Até {money(Math.max(0,remaining))} ainda pode ser estornado deste lançamento. Para compra parcelada, esta ação corresponde apenas à parcela escolhida.</p>}
      {operation==='edit'&&<><label>Categoria<input name="category" maxLength={100} defaultValue={charge.category}/></label><p className="finance-scope">O valor é o de cada lançamento selecionado, não o total da compra. {targets.length} registro(s) serão alterados. O número de parcelas será preservado.</p></>}
      <div className="entry-form-grid"><label>{operation==='refund'?'Data do estorno':'Data da compra'}<input type="date" name="date" required defaultValue={operation==='refund'?today:charge.date} disabled={scope!=='one'}/></label><label>{operation==='refund'?'Fatura do crédito':'Fatura do lançamento'}<input type="month" name="month" required defaultValue={operation==='refund'?suggestInvoiceMonth(data,charge.cardId,today):charge.month} disabled={scope!=='one'}/></label></div>
      {operation==='refund'&&<p className="finance-scope">Será criado um crédito separado nesta fatura. A compra original será mantida; não há reembolso bancário automático.</p>}
    </>}
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="modal-actions"><button type="button" className="capture" onClick={onClose}>Cancelar</button><button type="submit" className="primary">{operation==='delete'?'Confirmar exclusão de teste':operation==='refund'?'Registrar crédito de teste':'Salvar alterações de teste'}</button></div>
  </form></dialog>;
}
