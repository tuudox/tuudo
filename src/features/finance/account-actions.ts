import type {Account,Card,FinanceData} from './finance-data';
const validName=(name:string)=>{if(!name.trim()||name.trim().length>100)throw new Error('Informe um nome de até 100 caracteres.');return name.trim();};
export function saveAccount(data:FinanceData,input:Account):FinanceData{
  const old=data.accounts.find(a=>a.id===input.id);
  if(!['BRL','USD'].includes(input.currency)||!Number.isSafeInteger(input.balance))throw new Error('Confira a moeda e o saldo.');
  if(old&&(old.currency!==input.currency||old.balance!==input.balance))throw new Error('Moeda e saldo de uma conta existente são preservados. Ajuste o saldo pelos lançamentos.');
  return {...data,edited:true,accounts:old?data.accounts.map(a=>a.id===input.id?{...old,name:validName(input.name)}:a):[...data.accounts,{...input,name:validName(input.name)}]};
}
export function removeAccount(data:FinanceData,id:string):FinanceData{
  const account=data.accounts.find(a=>a.id===id);
  if(!account)throw new Error('Conta não encontrada.');
  if(account.balance!==0||data.movements.some(m=>m.accountId===id)||data.transfers.some(t=>t.fromId===id||t.toId===id)||data.cards.some(c=>c.defaultAccountId===id)||data.invoiceLinks?.some(l=>l.accountId===id)||data.investments?.some(item=>item.accountId===id)||data.investmentOperations?.some(item=>item.accountId===id))throw new Error('Esta conta tem saldo, histórico ou vínculos. Arquive para preservá-los.');
  return {...data,edited:true,accounts:data.accounts.filter(a=>a.id!==id)};
}
export function saveCard(data:FinanceData,input:Card):FinanceData{
  const name=validName(input.name);
  if(!Number.isSafeInteger(input.limit)||input.limit<0||![input.closingDay,input.dueDay].every(d=>Number.isInteger(d)&&d>=1&&d<=31))throw new Error('Confira o limite e os dias de 1 a 31.');
  if(input.defaultAccountId&&!data.accounts.some(a=>a.id===input.defaultAccountId&&a.currency==='BRL'&&!a.archived))throw new Error('Escolha uma conta ativa em reais.');
  const card={...input,name,bank:input.bank.trim().slice(0,100)};
  return {...data,edited:true,cards:data.cards.some(c=>c.id===input.id)?data.cards.map(c=>c.id===input.id?card:c):[...data.cards,card]};
}
export function removeCard(data:FinanceData,id:string):FinanceData{
  if(data.charges.some(c=>c.cardId===id)||data.cardRecurring?.some(c=>c.cardId===id)||data.invoiceLinks?.some(l=>l.cardId===id))throw new Error('Este cartão tem histórico ou vínculos. Desative para preservá-los.');
  return {...data,edited:true,cards:data.cards.filter(c=>c.id!==id)};
}
