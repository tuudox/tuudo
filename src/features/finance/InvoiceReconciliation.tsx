import {useEffect,useRef,useState} from 'react';
import {invoiceOutstanding,type FinanceData} from './finance-data';
import {maskAmount,readAmount} from './entry-actions';
import {confirmInvoicePayment,payInvoice,type InvoicePaymentInput} from './payment-actions';
import { MoneyValue } from './MoneyValue';

export function InvoicePaymentDialog({data,cardId,month,onChange,onClose}:{data:FinanceData;cardId:string;month:string;onChange:(d:FinanceData)=>void;onClose:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const card=data.cards.find(c=>c.id===cardId)!;
  const link=data.invoiceLinks?.find(l=>l.cardId===cardId&&l.month===month);
  const reserved=data.movements.filter(m=>link?.movementIds.includes(m.id)&&m.status==='pendente').reduce((n,m)=>n+m.cents,0);
  const available=Math.max(0,invoiceOutstanding(data,cardId,month)-reserved);
  const [account,setAccount]=useState(link?.accountId||card.defaultAccountId||'');
  const [mode,setMode]=useState<InvoicePaymentInput['mode']>('total');
  const [amount,setAmount]=useState(maskAmount(String(available)));
  const [error,setError]=useState('');
  const [reason,setReason]=useState('');
  useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>dialog?.close();},[]);
  const difference=(()=>{try{return readAmount(amount)-available;}catch{return 0;}})();
  return <dialog ref={ref} className="modal entry-modal" aria-labelledby="invoice-payment-title" onCancel={onClose}><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{
    onChange(payInvoice(data,{id:crypto.randomUUID(),cardId,month,accountId:account,cents:mode==='total'?available:readAmount(amount),date:String(f.get('date')),status:f.get('status')==='pago'?'pago':'pendente',mode,reason}));onClose();
  }catch(err){setError(err instanceof Error?err.message:'Confira os campos.');}}}><h2 id="invoice-payment-title">Pagar fatura</h2><p>{card.name} · {month.split('-').reverse().join('/')} · <MoneyValue cents={available} /> sem pagamento vinculado</p><p className="entry-notice">A conta escolhida vale para esta fatura. A conta padrão do cartão será preservada. Diferenças ficam registradas separadamente das compras.</p>
    <label>Conta de pagamento<select required aria-label="Conta de pagamento" value={account} onChange={e=>setAccount(e.target.value)}><option value="">Selecione uma conta em reais</option>{data.accounts.filter(a=>a.currency==='BRL'&&!a.archived).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
    <label>Forma de pagamento<select aria-label="Forma de pagamento" value={mode} onChange={e=>{const next=e.target.value as InvoicePaymentInput['mode'];setMode(next);setAmount(maskAmount(String(available)));setError('');}}><option value="total">Total · quitar saldo restante</option><option value="partial">Parcial · informar valor</option><option value="adjusted">Quitar com ajuste do valor cobrado</option></select></label>
    <label>{mode==='adjusted'?'Valor cobrado pelo banco':'Valor do pagamento'}<input aria-label={mode==='adjusted'?'Valor cobrado pelo banco':'Valor do pagamento'} required inputMode="numeric" readOnly={mode==='total'} value={amount} onChange={e=>{try{setAmount(maskAmount(e.target.value));setError('');}catch{setError('Valor acima do limite.');}}}/></label>
    {mode==='adjusted'&&<><p className="payment-difference">Diferença registrada: {difference>0?'+':''}<MoneyValue cents={difference} /></p><label>Motivo do ajuste<input required={difference!==0} maxLength={200} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Ex.: diferença de arredondamento"/></label><p className="entry-notice">O ajuste aumenta ou reduz a fatura sem modificar as compras. O valor informado quitará o saldo ainda sem pagamento vinculado.</p></>}
    {mode==='partial'&&<p className="entry-notice">O valor restante continuará em aberto.</p>}
    <div className="entry-form-grid"><label>Data do pagamento<input name="date" type="date" required defaultValue={`${month}-${String(Math.min(card.dueDay,new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate())).padStart(2,'0')}`}/></label><label>Situação do pagamento<select name="status" aria-label="Situação do pagamento" defaultValue="pago"><option value="pago">Pago · debitar a conta</option><option value="pendente">Previsto · somente projetar</option></select></label></div>
    {error&&<p role="alert" className="form-error">{error}</p>}<div className="modal-actions"><button className="capture" type="button" onClick={onClose}>Cancelar</button><button className="primary" disabled={!available}>Confirmar pagamento</button></div>
  </form></dialog>;
}

export function InvoiceReconciliation({data,cardId,month,onChange}:{data:FinanceData;cardId:string;month:string;onChange:(d:FinanceData)=>void}){
  const link=data.invoiceLinks?.find(l=>l.cardId===cardId&&l.month===month);
  const card=data.cards.find(c=>c.id===cardId)!;
  const [account,setAccount]=useState(link?.accountId||card.defaultAccountId||'');
  const [paying,setPaying]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const remaining=invoiceOutstanding(data,cardId,month);
  const linked=data.movements.filter(m=>link?.movementIds.includes(m.id));
  const reserved=linked.filter(m=>m.status==='pendente').reduce((n,m)=>n+m.cents,0);
  const effectiveAccount=link?.accountId||card.defaultAccountId;
  const candidates=data.movements.filter(m=>m.type==='despesa'&&m.accountId===account&&!data.invoiceLinks?.some(l=>l.movementIds.includes(m.id)));
  function save(ids:string[]){
    onChange({...data,edited:true,invoiceLinks:[...(data.invoiceLinks||[]).filter(l=>!(l.cardId===cardId&&l.month===month)),{...link,cardId,month,accountId:account,movementIds:ids}]});
  }
  return <section className="panel invoice-reconciliation" aria-label="Conciliação da fatura"><div className="invoice-payment-heading"><div><span className="eyebrow">PAGAMENTO DA FATURA</span><h2>Saldo em aberto: <strong><MoneyValue cents={remaining} /></strong></h2><p>Conta {link?.accountId?'desta fatura':'padrão'}: {data.accounts.find(a=>a.id===effectiveAccount)?.name||'Escolher ao pagar'}</p>{reserved>0&&<p>Já previsto: <MoneyValue cents={reserved} />. Confirme o pagamento abaixo quando ocorrer o débito.</p>}</div><button className="primary" onClick={()=>setPaying(true)} disabled={remaining-reserved<=0}>Pagar fatura</button></div>
    <details><summary>Conferir pagamentos, conta desta fatura e ajustes</summary><p className="entry-notice">Os pagamentos registrados já compõem a base. Vincule apenas despesas adicionais que correspondam aos registros ainda em aberto. Nenhuma descrição é reconhecida automaticamente.</p>
    <label>Conta desta fatura<select aria-label="Conta desta fatura" value={account} onChange={e=>setAccount(e.target.value)}><option value="">Selecione uma conta em reais</option>{data.accounts.filter(a=>a.currency==='BRL'&&!a.archived).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><button className="capture" disabled={!account} onClick={()=>{save(link?.movementIds||[]);setNotice('Conta definida para esta fatura. Conta padrão preservada.');}}>Usar esta conta na projeção</button>
    {account&&<details><summary>Vincular pagamento já lançado</summary><p>Confira descrição, data, situação e valor. Vincular preserva o saldo da conta.</p>{candidates.map(m=><div className="invoice-payment" key={m.id}><span>{m.title} · {m.date.split('-').reverse().join('/')} · {m.status} · <MoneyValue cents={m.cents} /></span><button className="capture" disabled={m.cents>Math.max(0,remaining-reserved)} aria-label={'Vincular pagamento '+m.title} onClick={()=>{save([...(link?.movementIds||[]),m.id]);setNotice('Pagamento vinculado sem novo débito.');}}>Vincular</button></div>)}{!candidates.length&&<p>Nenhuma despesa disponível nesta conta.</p>}</details>}
    {linked.length>0&&<><h3>Pagamentos vinculados</h3>{linked.map(m=><div key={m.id} className="invoice-payment"><span>{m.title} · <MoneyValue cents={m.cents} /> · {m.status} · {data.accounts.find(a=>a.id===m.accountId)?.name}</span><div className="entry-actions">{m.status==='pendente'&&<button className="capture" aria-label={'Confirmar pagamento '+m.title} onClick={()=>{try{onChange(confirmInvoicePayment(data,m.id));setError('');setNotice('Pagamento confirmado. Conta debitada uma vez.');}catch(err){setError(err instanceof Error?err.message:'Confira o pagamento.');}}}>Marcar como pago</button>}<button className="capture" aria-label={'Desvincular '+m.title} onClick={()=>{save(linked.filter(x=>x.id!==m.id).map(x=>x.id));setNotice('Vínculo removido. A despesa e os ajustes foram preservados.');}}>Desvincular</button></div></div>)}</>}
    {!!link?.adjustments?.length&&<><h3>Ajustes do valor cobrado</h3>{link.adjustments.map(a=><p key={a.id}>{a.cents>0?'+':''}<MoneyValue cents={a.cents} /> · {a.reason}</p>)}</>}
    </details>{error&&<p role="alert" className="form-error">{error}</p>}<p role="status" className="entry-feedback">{notice}</p>
    {paying&&<InvoicePaymentDialog data={data} cardId={cardId} month={month} onChange={onChange} onClose={()=>{setPaying(false);setNotice('');}}/>}
  </section>;
}
