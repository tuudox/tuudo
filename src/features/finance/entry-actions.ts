import type {FinanceData,Movement,Transfer} from './finance-data';
export type EntryInput = {id:string;type:'receita'|'despesa'|'transferencia';title:string;date:string;cents:number;accountId:string;toId:string;category:string;status:'pago'|'pendente'};
export function readAmount(value:string) {
  if(!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(value.trim())) throw new Error('Informe o valor em reais ou dólares usando vírgula nos centavos.');
  const [whole,fraction='']=value.trim().replaceAll('.','').split(',');
  const result=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  if(!Number.isSafeInteger(result)||result<=0||result>99999999999) throw new Error('Informe um valor maior que zero e menor que 1 bilhão.');
  return result;
}
export function saveEntry(data:FinanceData,input:EntryInput):FinanceData {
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
    const movement:Movement={id:input.id,accountId:input.accountId,title,date:input.date,cents:input.cents,type:input.type,status:input.status,category:input.category.trim()||'Sem categoria'};
    movements.push(movement);affect(movement,1);
  }
  const accounts=data.accounts.map(a=>{const balance=a.balance+(deltas.get(a.id)||0);if(!Number.isSafeInteger(balance))throw new Error('O saldo excede o limite suportado.');return {...a,balance};});
  return {...data,accounts,movements,transfers,edited:true};
}
