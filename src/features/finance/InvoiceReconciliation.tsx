import {useState} from 'react';
import {invoiceOutstanding,money,type FinanceData} from './finance-data';
import {maskAmount,readAmount,saveEntry} from './entry-actions';

export function InvoiceReconciliation({data,cardId,month,onChange}:{data:FinanceData;cardId:string;month:string;onChange:(d:FinanceData)=>void}){
  const link=data.invoiceLinks?.find(l=>l.cardId===cardId&&l.month===month);
  const [account,setAccount]=useState(link?.accountId||'');
  const [amount,setAmount]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const card=data.cards.find(c=>c.id===cardId)!;
  const remaining=invoiceOutstanding(data,cardId,month);
  const linked=data.movements.filter(m=>link?.movementIds.includes(m.id));
  const candidates=data.movements.filter(m=>m.type==='despesa'&&m.accountId===account&&!data.invoiceLinks?.some(l=>l.movementIds.includes(m.id)));
  function save(next:FinanceData,ids:string[]){
    onChange({...next,edited:true,invoiceLinks:[...(next.invoiceLinks||[]).filter(l=>!(l.cardId===cardId&&l.month===month)),{cardId,month,accountId:account,movementIds:ids}]});
  }
  return <section className="panel invoice-reconciliation" aria-label="Conciliação da fatura"><h2>Pagamento e conta da fatura</h2><p>Saldo em aberto: <strong>{money(remaining)}</strong>. Os registros pagos do backup já estão considerados. Vincule apenas pagamentos adicionais que correspondam aos registros ainda em aberto.</p><p className="entry-notice">Conferência manual: nenhuma descrição é tratada automaticamente como pagamento. Os saldos do backup já incluem as despesas pagas.</p>
    <label>Conta de pagamento<select aria-label="Conta de pagamento" value={account} disabled={linked.length>0} onChange={e=>{setAccount(e.target.value);setNotice('');}}><option value="">Selecione uma conta em reais</option>{data.accounts.filter(a=>a.currency==='BRL').map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
    <button className="capture" disabled={!account} onClick={()=>{save(data,link?.movementIds||[]);setNotice('Conta definida para a projeção desta fatura.');}}>Usar esta conta na projeção</button>
    {account&&<><details><summary>Vincular pagamento já lançado</summary><p>Escolha uma despesa existente. Ela será vinculada sem debitar a conta novamente. Confira descrição, data, situação e valor.</p>{candidates.map(m=><div className="invoice-payment" key={m.id}><span>{m.title} · {m.date.split('-').reverse().join('/')} · {m.status} · {money(m.cents)}</span><button className="capture" disabled={m.cents>Math.max(0,remaining-linked.filter(x=>x.status==='pendente').reduce((n,x)=>n+x.cents,0))} aria-label={'Vincular pagamento '+m.title} onClick={()=>{save(data,[...(link?.movementIds||[]),m.id]);setNotice('Pagamento vinculado. O saldo da conta foi preservado.');}}>Vincular</button></div>)}{!candidates.length&&<p>Nenhuma despesa disponível nesta conta.</p>}</details>
    <form onSubmit={e=>{e.preventDefault();setError('');const fields=new FormData(e.currentTarget);try{
      const cents=readAmount(amount);
      const reserved=linked.filter(m=>m.status==='pendente').reduce((n,m)=>n+m.cents,0);
      if(cents>remaining-reserved)throw new Error('O valor excede o saldo ainda sem pagamento vinculado. Revise os vínculos.');
      const id=crypto.randomUUID();
      const next=saveEntry(data,{id,type:'despesa',title:`Fatura ${card.name} · ${month}`,date:String(fields.get('date')),cents,accountId:account,toId:'',category:'Pagamento de fatura',status:fields.get('status')==='pago'?'pago':'pendente'});
      save(next,[...(link?.movementIds||[]),id]);setAmount('');setNotice('Pagamento registrado nesta sessão. Saldo e projeção atualizados.');
    }catch(err){setError(err instanceof Error?err.message:'Confira os campos.');}}}><h3>Registrar novo pagamento</h3><p className="entry-notice">Use somente se esta despesa ainda não existe. Aceita pagamento parcial. Pago debita a conta; previsto entra apenas na projeção.</p><div className="entry-form-grid"><label>Valor do pagamento<input aria-label="Valor do pagamento" inputMode="numeric" required value={amount} onChange={e=>{try{setAmount(maskAmount(e.target.value));}catch{setError('Valor acima do limite.');}}}/></label><label>Data do pagamento<input name="date" type="date" required defaultValue={`${month}-${String(Math.min(card.dueDay,new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate())).padStart(2,'0')}`}/></label><label>Situação do pagamento<select name="status" aria-label="Situação do pagamento"><option value="pendente">Previsto</option><option value="pago">Pago</option></select></label></div><button className="capture" disabled={!remaining}>Registrar pagamento</button></form></>}
    {linked.length>0&&<><h3>Pagamentos vinculados</h3>{linked.map(m=><div key={m.id} className="invoice-payment"><span>{m.title} · {money(m.cents)} · {m.status}</span><button className="capture" aria-label={'Desvincular '+m.title} onClick={()=>{save(data,linked.filter(x=>x.id!==m.id).map(x=>x.id));setNotice('Vínculo removido. A despesa continua em Lançamentos.');}}>Desvincular</button></div>)}</>}
    {error&&<p role="alert" className="form-error">{error}</p>}<p role="status" className="entry-feedback">{notice}</p><small>Estornos reduzem o saldo da fatura que recebe o crédito. Crédito excedente não vira dinheiro na conta. Ajustes somente nesta sessão.</small>
  </section>;
}
