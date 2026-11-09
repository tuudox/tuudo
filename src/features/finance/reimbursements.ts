import type { FinanceData } from './finance-data';

const normalized=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g,' ').trim();

export function isParentExpenseCategory(category:string){
  const value=normalized(category);
  return value==='contas pai e mae'||value==='conta pai e mae'||value==='pais mae';
}

export function isReimbursableExpense(expense:{category:string;reimbursable?:boolean}){
  return expense.reimbursable===true||isParentExpenseCategory(expense.category);
}

export function isReimbursementIncome(movement:{type:string;category:string;reimbursementOf?:string}){
  return movement.type==='receita'&&(Boolean(movement.reimbursementOf)||normalized(movement.category).includes('reembolso'));
}

export type ReimbursementClaim={key:string;title:string;category:string;date:string;cents:number;currency:string;paid:number;expected:number;available:number;source:'conta'|'cartao'};

export function reimbursementClaims(data:FinanceData,options:{currency?:string;excludeMovementId?:string}={}):ReimbursementClaim[]{
  const claims:ReimbursementClaim[]=[];
  for(const item of data.movements){
    if(item.type!=='despesa'||item.status!=='pago'||!isReimbursableExpense(item))continue;
    const currency=data.accounts.find(account=>account.id===item.accountId)?.currency||'BRL';
    if(options.currency&&currency!==options.currency)continue;
    claims.push({key:`movement:${item.id}`,title:item.title,category:item.category,date:item.date,cents:item.cents,currency,paid:0,expected:0,available:item.cents,source:'conta'});
  }
  for(const item of data.charges){
    if(!isReimbursableExpense(item)||item.refundOf)continue;
    if(options.currency&&options.currency!=='BRL')continue;
    claims.push({key:`charge:${item.id}`,title:item.title,category:item.category,date:item.date,cents:item.cents,currency:'BRL',paid:0,expected:0,available:item.cents,source:'cartao'});
  }
  const byKey=new Map(claims.map(item=>[item.key,item]));
  for(const item of data.movements){
    if(item.id===options.excludeMovementId||!isReimbursementIncome(item)||!item.reimbursementOf)continue;
    const claim=byKey.get(item.reimbursementOf);if(!claim)continue;
    if(item.status==='pago')claim.paid+=item.cents;else claim.expected+=item.cents;
  }
  for(const claim of claims)claim.available=Math.max(0,claim.cents-claim.paid-claim.expected);
  return claims.sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title,'pt-BR'));
}
