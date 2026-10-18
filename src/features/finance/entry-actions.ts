import type {FinanceData,Movement,Transfer} from './finance-data';
import {materializeRecurring,shiftMonth,suggestInvoiceMonth} from './card-actions';
export type EntryInput = {id:string;type:'receita'|'despesa'|'transferencia';title:string;date:string;cents:number;accountId:string;toId:string;category:string;status:'pago'|'pendente'};
export function maskAmount(value:string) {
  const digits=value.replace(/\D/g,'').replace(/^0+(?=\d)/,'');
  if(digits.length>11) throw new Error('O valor máximo é 999.999.999,99.');
  return digits ? new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(digits)/100) : '';
}
export type CardPurchaseInput={id:string;cardId:string;title:string;category:string;date:string;month:string;cents:number;installments:number;amountMode?:'total'|'installment';recurring?:boolean};
export function saveCardPurchase(data:FinanceData,input:CardPurchaseInput):FinanceData {
  if(!data.cards.some(c=>c.id===input.cardId&&c.active))throw new Error('Escolha um cartão ativo.');
  const title=input.title.trim();
  if(!title||title.length>160)throw new Error('Informe uma descrição de até 160 caracteres.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(input.date)||new Date(input.date+'T12:00:00Z').toISOString().slice(0,10)!==input.date)throw new Error('Informe uma data válida.');
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month)||input.month<input.date.slice(0,7))throw new Error('A primeira fatura deve ser no mês da compra ou depois.');
  if(!Number.isInteger(input.installments)||input.installments<1||input.installments>120)throw new Error('Escolha de 1 a 120 parcelas.');
  if(!Number.isSafeInteger(input.cents)||input.cents<(input.amountMode==='installment'||input.recurring?1:input.installments)||input.cents>99999999999)throw new Error('O valor total deve permitir parcelas de pelo menos um centavo.');
  if(data.charges.some(c=>c.id.startsWith(`${input.id}-`)))throw new Error('Esta compra já foi registrada.');
  const earliest=suggestInvoiceMonth(data,input.cardId,input.date);
  if(input.month<earliest)throw new Error('Esta fatura já está fechada ou paga. A primeira fatura disponível é '+earliest+'.');
  if(input.recurring){
    if((data.cardRecurring||[]).some(p=>p.id===input.id))throw new Error('Esta recorrência já foi registrada.');
    return materializeRecurring({...data,edited:true,cardRecurring:[...(data.cardRecurring||[]),{id:input.id,cardId:input.cardId,title,category:input.category.trim()||'Sem categoria',cents:input.cents,startMonth:input.month,startDate:input.date,skippedMonths:[],recordedAt:new Date().toISOString()}]},shiftMonth(input.month,11));
  }
  const total=input.amountMode==='installment'?input.cents*input.installments:input.cents;
  if(!Number.isSafeInteger(total)||total>99999999999)throw new Error('O total da compra excede o limite suportado.');
  const [year,month]=input.month.split('-').map(Number),base=Math.floor(total/input.installments),remainder=total%input.installments;
  const charges=Array.from({length:input.installments},(_,i)=>{
    const index=year*12+month-1+i;
    return {id:`${input.id}-${i+1}`,recordedAt:new Date().toISOString(),purchaseId:input.id,cardId:input.cardId,title,category:input.category.trim()||'Sem categoria',date:input.date,month:`${Math.floor(index/12)}-${String(index%12+1).padStart(2,'0')}`,installment:i+1,installments:input.installments,cents:base+(i<remainder?1:0),status:'aberta' as const};
  });
  return {...data,charges:[...data.charges,...charges],edited:true};
}
export function readAmount(value:string) {
  if(!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(value.trim())) throw new Error('Informe o valor em reais ou dólares usando vírgula nos centavos.');
  const [whole,fraction='']=value.trim().replaceAll('.','').split(',');
  const result=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  if(!Number.isSafeInteger(result)||result<=0||result>99999999999) throw new Error('Informe um valor maior que zero e menor que 1 bilhão.');
  return result;
}
export function saveEntry(data:FinanceData,input:EntryInput):FinanceData {
  if(data.invoiceLinks?.some(l=>l.movementIds.includes(input.id)))throw new Error('Desvincule este pagamento em Faturas antes de editar. A despesa será preservada.');
  const title=input.title.trim();
  if(!title||title.length>160) throw new Error('Informe uma descrição de até 160 caracteres.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(input.date)||new Date(input.date+'T12:00:00Z').toISOString().slice(0,10)!==input.date) throw new Error('Informe uma data válida.');
  if(!Number.isSafeInteger(input.cents)||input.cents<=0) throw new Error('Informe um valor válido.');
  const account=data.accounts.find(a=>a.id===input.accountId);
  if(!account) throw new Error('Escolha uma conta.');
  const target=data.accounts.find(a=>a.id===input.toId);
  if(input.type==='transferencia'&&(!target||target.id===account.id||target.currency!==account.currency)) throw new Error('Escolha duas contas diferentes da mesma moeda. Câmbio será tratado em outra etapa.');
  const deltas=new Map<string,number>();
  const delta=(id:string,value:number)=>deltas.set(id,(deltas.get(id)||0)+value);
  const affect=(entry:Movement|Transfer,sign:number)=>{
    if(entry.status!=='pago')return;
    if('fromId' in entry){delta(entry.fromId,-entry.cents*sign);delta(entry.toId,entry.cents*sign);}
    else delta(entry.accountId,entry.cents*(entry.type==='receita'?1:-1)*sign);
  };
  const oldMovement=data.movements.find(m=>m.id===input.id), oldTransfer=data.transfers.find(t=>t.id===input.id);
  if(oldMovement)affect(oldMovement,-1);if(oldTransfer)affect(oldTransfer,-1);
  const movements=data.movements.filter(m=>m.id!==input.id), transfers=data.transfers.filter(t=>t.id!==input.id);
  if(input.type==='transferencia'){
    const transfer:Transfer={id:input.id,fromId:input.accountId,toId:input.toId,title,date:input.date,cents:input.cents,status:input.status};
    transfers.push(transfer);affect(transfer,1);
  }else{
    const movement:Movement={id:input.id,accountId:input.accountId,title,date:input.date,cents:input.cents,type:input.type,status:input.status,category:input.category.trim()||'Sem categoria',recordedAt:new Date().toISOString()};
    movements.push(movement);affect(movement,1);
  }
  const accounts=data.accounts.map(a=>{const balance=a.balance+(deltas.get(a.id)||0);if(!Number.isSafeInteger(balance))throw new Error('O saldo excede o limite suportado.');return {...a,balance};});
  return {...data,accounts,movements,transfers,edited:true};
}

export function removeEntry(data: FinanceData, id: string): FinanceData {
  if (data.invoiceLinks?.some(l => l.movementIds.includes(id))) throw new Error('Desvincule este pagamento em Faturas antes de excluir. A despesa será preservada.');
  const movement = data.movements.find(m => m.id === id);
  const transfer = data.transfers.find(t => t.id === id);
  if (!movement && !transfer) throw new Error('Esse lançamento já não está disponível.');
  const accounts = data.accounts.map(account => {
    let delta = 0;
    if (movement && movement.status === 'pago' && movement.accountId === account.id) delta = movement.type === 'receita' ? -movement.cents : movement.cents;
    if (transfer && transfer.status === 'pago') {
      if (transfer.fromId === account.id) delta += transfer.cents;
      if (transfer.toId === account.id) delta -= transfer.cents;
    }
    return { ...account, balance: account.balance + delta };
  });
  return { ...data, accounts, movements: data.movements.filter(item => item.id !== id), transfers: data.transfers.filter(item => item.id !== id), edited: true };
}
