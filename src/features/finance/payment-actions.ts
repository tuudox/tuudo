import {invoiceOutstanding,type FinanceData,type InvoiceLink} from './finance-data';
import {saveEntry} from './entry-actions';
import {validDate} from './card-actions';
export type InvoicePaymentInput={id:string;cardId:string;month:string;accountId:string;cents:number;date:string;status:'pago'|'pendente';mode:'total'|'partial'|'adjusted';reason?:string};
export function payInvoice(data:FinanceData,input:InvoicePaymentInput):FinanceData{
  const card=data.cards.find(c=>c.id===input.cardId);
  if(!card||!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month))throw new Error('Fatura inválida.');
  if(!data.accounts.some(a=>a.id===input.accountId&&a.currency==='BRL'&&!a.archived))throw new Error('Selecione uma conta ativa em reais.');
  if(!validDate(input.date)||!Number.isSafeInteger(input.cents)||input.cents<=0||input.cents>99999999999)throw new Error('Confira a data e o valor do pagamento.');
  if(data.movements.some(m=>m.id===input.id))throw new Error('Este pagamento já foi registrado.');
  const old=data.invoiceLinks?.find(l=>l.cardId===input.cardId&&l.month===input.month);
  const reserved=data.movements.filter(m=>old?.movementIds.includes(m.id)&&m.status==='pendente').reduce((n,m)=>n+m.cents,0);
  const available=invoiceOutstanding(data,input.cardId,input.month)-reserved;
  if(available<=0)throw new Error('Não há saldo sem pagamento vinculado. Revise os pagamentos previstos.');
  if(input.mode==='total'&&input.cents!==available)throw new Error('O saldo mudou. Confira o valor para quitar.');
  if(input.mode==='partial'&&input.cents>available)throw new Error('O pagamento parcial não pode exceder o saldo. Use ajuste do valor cobrado.');
  const difference=input.mode==='adjusted'?input.cents-available:0;
  if(difference&&!input.reason?.trim())throw new Error('Informe o motivo da diferença para manter o registro do ajuste.');
  const next=saveEntry(data,{id:input.id,type:'despesa',title:`Fatura ${card.name} · ${input.month}`,date:input.date,cents:input.cents,accountId:input.accountId,toId:'',category:'Pagamento de fatura',status:input.status});
  const link:InvoiceLink={...old,cardId:input.cardId,month:input.month,accountId:input.accountId,movementIds:[...(old?.movementIds||[]),input.id],adjustments:[...(old?.adjustments||[]),...(difference?[{id:input.id,cents:difference,reason:input.reason!.trim().slice(0,200),recordedAt:new Date().toISOString()}]:[])]};
  return {...next,invoiceLinks:[...(next.invoiceLinks||[]).filter(l=>!(l.cardId===input.cardId&&l.month===input.month)),link]};
}
export function confirmInvoicePayment(data:FinanceData,id:string):FinanceData{
  const movement=data.movements.find(m=>m.id===id);
  const links=data.invoiceLinks||[];
  if(!movement||!links.some(l=>l.movementIds.includes(id))||movement.status!=='pendente')throw new Error('Pagamento previsto não encontrado.');
  const next=saveEntry({...data,invoiceLinks:links.map(l=>({...l,movementIds:l.movementIds.filter(i=>i!==id)}))},{...movement,toId:'',status:'pago'});
  return {...next,invoiceLinks:links};
}
