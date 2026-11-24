import type {CardCharge,FinanceData} from './finance-data';
import {invoiceOutstanding} from './finance-data';
export type CardScope='one'|'future'|'purchase';
export const monthIndex=(m:string)=>{const [y,n]=m.split('-').map(Number);return y*12+n-1;};
export function shiftMonth(m:string,delta:number){const i=monthIndex(m)+delta;return `${Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}`;}
export function validDate(date:string){return /^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date+'T12:00:00Z'))&&new Date(date+'T12:00:00Z').toISOString().slice(0,10)===date;}
export const validMonth=(m:string)=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m);
export function isInvoiceSettled(data:FinanceData,cardId:string,month:string){
  const debits=data.charges.filter(c=>c.cardId===cardId&&c.month===month&&c.cents>0);
  if(!debits.length)return false;
  const hasPayment=data.invoiceLinks?.some(link=>link.cardId===cardId&&link.month===month&&
    link.movementIds.some(id=>data.movements.some(m=>m.id===id&&m.status==='pago')));
  return debits.every(c=>c.status==='paga')||Boolean(hasPayment&&invoiceOutstanding(data,cardId,month)===0);
}
export function suggestInvoiceMonth(data:FinanceData,cardId:string,date:string){
  const card=data.cards.find(c=>c.id===cardId);
  if(!card||!validDate(date))return '';
  const [year,month,day]=date.split('-').map(Number);
  const lastDay=new Date(Date.UTC(year,month,0)).getUTCDate();
  let candidate=shiftMonth(date.slice(0,7),(day>=Math.min(card.closingDay,lastDay)?1:0)+(card.dueDay<=card.closingDay?1:0));
  for(let i=0;i<120;i++){
    if(!isInvoiceSettled(data,cardId,candidate))return candidate;
    candidate=shiftMonth(candidate,1);
  }
  throw new Error('Não foi possível sugerir a fatura. Confira o cadastro do cartão.');
}
export function materializeRecurring(data:FinanceData,through:string):FinanceData{
  if(!validMonth(through))return data;
  const charges=[...data.charges],ids=new Set(charges.map(c=>c.id));
  for(const plan of data.cardRecurring||[]){
    const end=plan.endMonth&&plan.endMonth<through?plan.endMonth:through;
    const count=monthIndex(end)-monthIndex(plan.startMonth)+1;
    const first=Math.max(0,count-1200);
    for(let i=first;i<count;i++){
      const month=shiftMonth(plan.startMonth,i),id=`${plan.id}:${month}`;
      if(ids.has(id)||plan.skippedMonths.includes(month))continue;
      const dateMonth=shiftMonth(plan.startDate.slice(0,7),i),[year,n]=dateMonth.split('-').map(Number);
      const day=Math.min(Number(plan.startDate.slice(8)),new Date(Date.UTC(year,n,0)).getUTCDate());
      charges.push({id,cardId:plan.cardId,title:plan.title,category:plan.category,cents:plan.cents,date:`${dateMonth}-${String(day).padStart(2,'0')}`,month,installment:1,installments:1,status:'aberta',recurringId:plan.id,occurrenceMonth:month,recordedAt:plan.recordedAt,expensePriority:plan.expensePriority,expenseFrequency:'fixed',reimbursable:plan.reimbursable});ids.add(id);
    }
  }
  return charges.length===data.charges.length?data:{...data,charges};
}
export function cardTargets(data:FinanceData,charge:CardCharge,scope:CardScope){
  if(scope==='one')return [charge];
  if(charge.recurringId)return data.charges.filter(c=>c.recurringId===charge.recurringId&&c.month>=charge.month);
  if(!charge.purchaseId)throw new Error('Este registro não tem um grupo de compra identificado. Altere somente este lançamento.');
  return data.charges.filter(c=>c.cardId===charge.cardId&&c.purchaseId===charge.purchaseId&&(scope==='purchase'||c.month>=charge.month));
}
export function editCardCharge(data:FinanceData,id:string,scope:CardScope,patch:{title:string;category:string;cents:number;date:string;month:string}):FinanceData{
  const charge=data.charges.find(c=>c.id===id);if(!charge)throw new Error('Lançamento não encontrado.');
  if(!patch.title.trim()||patch.title.trim().length>160||!Number.isSafeInteger(patch.cents)||patch.cents<=0||patch.cents>99999999999||!validDate(patch.date)||!validMonth(patch.month))throw new Error('Revise descrição, valor, data e fatura.');
  if(charge.cents>0){const refunded=-data.charges.filter(c=>c.refundOf===id).reduce((n,c)=>n+c.cents,0);if(patch.cents<refunded)throw new Error('O valor não pode ficar abaixo dos estornos registrados.');}
  if(charge.refundOf){const original=data.charges.find(c=>c.id===charge.refundOf);const other=-data.charges.filter(c=>c.refundOf===charge.refundOf&&c.id!==id).reduce((n,c)=>n+c.cents,0);if(!original||patch.cents+other>original.cents)throw new Error('O estorno excede o valor da compra.');}
  const targets=cardTargets(data,charge,scope),ids=new Set(targets.map(c=>c.id));
  for(const target of targets){const linked=data.movements.filter(item=>item.reimbursementOf===`charge:${target.id}`).reduce((sum,item)=>sum+item.cents,0);if(linked>patch.cents)throw new Error('O novo valor ficaria menor que os reembolsos já vinculados a esta compra.');}
  for(const target of targets){const refunded=-data.charges.filter(c=>c.refundOf===target.id).reduce((n,c)=>n+c.cents,0);if(target.cents>0&&patch.cents<refunded)throw new Error('Há parcelas com estorno maior que o novo valor.');}
  return {...data,edited:true,charges:data.charges.map(c=>ids.has(c.id)?{...c,recordedAt:new Date().toISOString(),title:patch.title.trim(),category:patch.category.trim()||'Sem categoria',cents:c.cents<0?-patch.cents:patch.cents,...(scope==='one'?{date:patch.date,month:patch.month}:{})}:c),cardRecurring:(data.cardRecurring||[]).map(p=>p.id===charge.recurringId&&scope!=='one'?{...p,title:patch.title.trim(),category:patch.category.trim()||'Sem categoria',cents:patch.cents}:p)};
}
export function deleteCardCharge(data:FinanceData,id:string,scope:CardScope):FinanceData{
  const charge=data.charges.find(c=>c.id===id);if(!charge)throw new Error('Lançamento não encontrado.');
  const targets=cardTargets(data,charge,scope),ids=new Set(targets.map(c=>c.id));
  if(targets.some(target=>data.movements.some(item=>item.reimbursementOf===`charge:${target.id}`)))throw new Error('Há reembolsos vinculados a esta compra. Desvincule os recebimentos antes de excluir.');
  return {...data,edited:true,charges:data.charges.filter(c=>!ids.has(c.id)&&(!c.refundOf||!ids.has(c.refundOf))),cardRecurring:(data.cardRecurring||[]).map(p=>p.id!==charge.recurringId?p:scope==='one'?{...p,skippedMonths:[...p.skippedMonths,charge.occurrenceMonth||charge.month]}:{...p,endMonth:p.endMonth&&p.endMonth<charge.month?p.endMonth:shiftMonth(charge.month,-1)})};
}
export function refundCardCharge(data:FinanceData,id:string,cents:number,month:string,date:string,refundId:string):FinanceData{
  const original=data.charges.find(c=>c.id===id);if(!original||original.cents<=0)throw new Error('Escolha uma compra ou parcela para estornar.');
  const refunded=-data.charges.filter(c=>c.refundOf===id).reduce((n,c)=>n+c.cents,0);
  if(!Number.isSafeInteger(cents)||cents<=0||cents+refunded>original.cents)throw new Error('O estorno deve ser positivo e não exceder o valor ainda não estornado deste lançamento.');
  if(!validMonth(month)||!validDate(date)||month<date.slice(0,7))throw new Error('Confira a data do estorno e a fatura de crédito.');
  if(data.charges.some(c=>c.id===refundId))throw new Error('Este estorno já foi registrado.');
  return {...data,edited:true,charges:[...data.charges,{id:refundId,cardId:original.cardId,title:`Estorno · ${original.title}`,category:original.category,date,month,installment:1,installments:1,cents:-cents,status:'aberta',refundOf:id}]};
}
