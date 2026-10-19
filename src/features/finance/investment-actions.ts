import type { FinanceData, Investment, InvestmentOperation, InvestmentQuote } from './finance-data';

export type InvestmentOperationInput = Omit<InvestmentOperation, 'id'|'cashApplied'> & { id?:string; cashApplied?:boolean };
const validDate=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(`${value}T12:00:00Z`))&&new Date(`${value}T12:00:00Z`).toISOString().slice(0,10)===value;
const normalize=(value:string)=>value.trim().toLocaleUpperCase('pt-BR').replace(/[^A-Z0-9]/g,'');
const sameAsset=(left:Pick<InvestmentOperation,'broker'|'accountId'|'ticker'>,right:Pick<InvestmentOperation,'broker'|'accountId'|'ticker'>)=>left.ticker.trim().toLocaleUpperCase('pt-BR')===right.ticker.trim().toLocaleUpperCase('pt-BR')&&(left.accountId&&right.accountId?left.accountId===right.accountId:normalize(left.broker)===normalize(right.broker));
const brl=(amount:number,rate:number)=>Math.round(amount*rate);
export function investmentCashDelta(operation:InvestmentOperation){
  return operation.kind==='compra'?-(operation.amountCents+operation.feeCents):operation.amountCents-operation.feeCents;
}
function accountsAfterCashOperation(data:FinanceData,previous:InvestmentOperation|undefined,next:InvestmentOperation|undefined){
  const deltas=new Map<string,number>();
  const add=(accountId:string,value:number)=>deltas.set(accountId,(deltas.get(accountId)||0)+value);
  if(previous?.accountId)add(previous.accountId,-investmentCashDelta(previous));
  if(next?.accountId)add(next.accountId,investmentCashDelta(next));
  return data.accounts.map(account=>{
    const delta=deltas.get(account.id)||0;
    if(!delta)return account;
    const balance=account.balance+delta;
    if(!Number.isSafeInteger(balance))throw new Error('O saldo da conta excede o limite suportado.');
    return {...account,balance};
  });
}

function replay(data:FinanceData,operations:InvestmentOperation[]):Investment[]{
  const positions=(data.investments||[]).map(item=>({...item}));
  for(const op of [...operations].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))){
    const found=positions.find(item=>sameAsset({broker:item.broker,accountId:item.accountId,ticker:item.ticker},op));
    const index=found?positions.indexOf(found):-1;
    if(op.kind==='dividendo')continue;
    if(op.kind==='compra'){
      const purchaseBrl=brl(op.amountCents,op.fxRateToBrl),costBrl=purchaseBrl+brl(op.feeCents,op.fxRateToBrl);
      if(index<0){positions.push({id:`operation:${op.id}`,ticker:op.ticker,name:op.name,type:op.assetType,quantity:op.quantity,currency:op.currency,broker:op.broker,accountId:op.accountId,currentValueBrl:purchaseBrl,costValueBrl:costBrl,active:true});continue;}
      const item=positions[index],marketPerUnit=item.quantity>0?item.currentValueBrl/item.quantity:op.amountCents*op.fxRateToBrl/op.quantity;
      positions[index]={...item,quantity:item.quantity+op.quantity,currentValueBrl:Math.round(item.currentValueBrl+marketPerUnit*op.quantity),costValueBrl:item.costValueBrl+costBrl,active:true,name:op.name||item.name,type:op.assetType||item.type};
      continue;
    }
    if(index<0||positions[index].quantity+1e-8<op.quantity)throw new Error(`Venda de ${op.ticker} excede a posição disponível.`);
    const item=positions[index],fraction=op.quantity/item.quantity;
    positions[index]={...item,quantity:Math.max(0,item.quantity-op.quantity),currentValueBrl:Math.max(0,item.currentValueBrl-Math.round(item.currentValueBrl*fraction)),costValueBrl:Math.max(0,item.costValueBrl-Math.round(item.costValueBrl*fraction)),active:item.quantity-op.quantity>1e-8};
  }
  return positions;
}

export type InvestmentPosition=Investment&{quote?:InvestmentQuote};
export function investmentPositions(data:FinanceData):InvestmentPosition[]{
  const quotes=new Map((data.investmentQuotes||[]).map(quote=>[quote.ticker.toLocaleUpperCase('pt-BR'),quote]));
  return replay(data,data.investmentOperations||[]).filter(item=>item.active&&item.quantity>0).map(item=>{
    const quote=quotes.get(item.ticker.toLocaleUpperCase('pt-BR'));
    if(!quote||item.currency&&item.currency!=='BRL'||quote.currency!=='BRL')return item;
    return {...item,currentValueBrl:Math.round(item.quantity*quote.price*100),quote};
  });
}

export function investmentPerformance(item:Pick<Investment,'currentValueBrl'|'costValueBrl'>){
  const gainLossBrl=item.currentValueBrl-item.costValueBrl;
  return {gainLossBrl,percent:item.costValueBrl>0?gainLossBrl/item.costValueBrl:undefined};
}

export function mergeInvestmentQuotes(data:FinanceData,updates:InvestmentQuote[]):FinanceData{
  const quotes=new Map((data.investmentQuotes||[]).map(quote=>[quote.ticker.toLocaleUpperCase('pt-BR'),quote]));
  for(const quote of updates){
    if(!quote.ticker.trim()||!Number.isFinite(quote.price)||quote.price<=0||quote.currency!=='BRL'||!Number.isFinite(Date.parse(quote.fetchedAt)))continue;
    quotes.set(quote.ticker.toLocaleUpperCase('pt-BR'),{...quote,ticker:quote.ticker.toLocaleUpperCase('pt-BR')});
  }
  return {...data,investmentQuotes:[...quotes.values()],edited:true};
}

export function saveInvestmentOperation(data:FinanceData,input:InvestmentOperationInput):FinanceData{
  const operation:InvestmentOperation={...input,id:input.id||crypto.randomUUID(),ticker:input.ticker.trim().toLocaleUpperCase('pt-BR'),name:input.name.trim(),broker:input.broker.trim(),assetType:input.assetType.trim(),notes:input.notes?.trim()||undefined,cashApplied:true};
  if(!validDate(operation.date))throw new Error('Informe uma data válida.');
  if(data.balanceDate&&operation.date<data.balanceDate)throw new Error(`Use uma data a partir do saldo-base (${data.balanceDate.split('-').reverse().join('/')}) para não duplicar posições do backup.`);
  if(!operation.broker||!operation.ticker)throw new Error('Informe a corretora e o ativo.');
  if(!Number.isFinite(operation.amountCents)||!Number.isSafeInteger(operation.amountCents)||operation.amountCents<=0)throw new Error('Informe um valor maior que zero.');
  if(!Number.isSafeInteger(operation.feeCents)||operation.feeCents<0||operation.feeCents>=operation.amountCents)throw new Error('Confira as taxas da operação.');
  if(!Number.isFinite(operation.fxRateToBrl)||operation.fxRateToBrl<=0||(operation.currency==='BRL'&&operation.fxRateToBrl!==1))throw new Error('Informe uma cotação válida para converter em reais.');
  if(!Number.isSafeInteger(brl(operation.amountCents,operation.fxRateToBrl))||!Number.isSafeInteger(brl(operation.feeCents,operation.fxRateToBrl)))throw new Error('O valor convertido ultrapassa o limite permitido.');
  if(operation.kind!=='dividendo'&&(!Number.isFinite(operation.quantity)||operation.quantity<=0||Number(operation.quantity.toFixed(8))!==operation.quantity))throw new Error('Informe uma quantidade válida com até oito casas decimais.');
  if(operation.kind==='dividendo'&&!operation.dividendType)throw new Error('Escolha o tipo de rendimento.');
  const current=data.investmentOperations||[];
  const previous=current.find(item=>item.id===operation.id);
  const hasLinkedInvestmentAccount=data.accounts.some(account=>/nomad|rico/i.test(account.name)||data.investments?.some(item=>item.accountId===account.id)||current.some(item=>item.accountId===account.id));
  if(hasLinkedInvestmentAccount&&!operation.accountId)throw new Error('Escolha a conta que será movimentada por esta operação.');
  if(operation.accountId){
    const account=data.accounts.find(item=>item.id===operation.accountId);
    if(!account)throw new Error('A conta de investimentos selecionada não existe.');
    if(account.currency!==operation.currency)throw new Error(`A moeda da conta ${account.name} (${account.currency}) precisa ser igual à moeda da operação (${operation.currency}).`);
  }
  const next=[...current.filter(item=>item.id!==operation.id),operation];
  replay(data,next);
  return {...data,accounts:accountsAfterCashOperation(data,previous?.cashApplied?previous:undefined,operation),investmentOperations:next,edited:true};
}

export function deleteInvestmentOperation(data:FinanceData,id:string):FinanceData{
  const next=(data.investmentOperations||[]).filter(item=>item.id!==id);
  replay(data,next);
  const previous=(data.investmentOperations||[]).find(item=>item.id===id);
  return {...data,accounts:accountsAfterCashOperation(data,previous?.cashApplied?previous:undefined,undefined),investmentOperations:next,edited:true};
}

export function investmentOperationBrl(operation:InvestmentOperation){return brl(operation.amountCents-operation.feeCents,operation.fxRateToBrl);}
