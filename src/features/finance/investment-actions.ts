import type { FinanceData, Investment, InvestmentOperation, InvestmentQuote, InvestmentHistoryPoint, InvestmentTransfer } from './finance-data';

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

type ReplayPosition=Investment&{costValueNative?:number};
type ReplayResult={positions:ReplayPosition[];issues:string[]};
function replay(data:FinanceData,operations:InvestmentOperation[]):ReplayResult{
  const positions:ReplayPosition[]=(data.investments||[]).map(item=>({...item}));
  const issues:string[]=[];
  for(const op of [...operations].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))){
    if(data.balanceDate&&op.date<data.balanceDate)continue;
    const found=positions.find(item=>sameAsset({broker:item.broker,accountId:item.accountId,ticker:item.ticker},op));
    const index=found?positions.indexOf(found):-1;
    if(op.kind==='dividendo')continue;
    if(op.kind==='compra'){
      if(!Number.isFinite(op.quantity)||op.quantity<=0){issues.push(`Compra de ${op.ticker} em ${op.date||'data não informada'}: quantidade inválida; mantive as posições anteriores.`);continue;}
      const purchaseBrl=brl(op.amountCents,op.fxRateToBrl),costBrl=purchaseBrl+brl(op.feeCents,op.fxRateToBrl);
      if(index<0){positions.push({id:`operation:${op.id}`,ticker:op.ticker,name:op.name,type:op.assetType,quantity:op.quantity,currency:op.currency,broker:op.broker,accountId:op.accountId,currentValueBrl:purchaseBrl,costValueBrl:costBrl,costValueNative:op.amountCents+op.feeCents,active:true});continue;}
      const item=positions[index],marketPerUnit=item.quantity>0?item.currentValueBrl/item.quantity:op.amountCents*op.fxRateToBrl/op.quantity;
      positions[index]={...item,quantity:item.quantity+op.quantity,currentValueBrl:Math.round(item.currentValueBrl+marketPerUnit*op.quantity),costValueBrl:item.costValueBrl+costBrl,costValueNative:item.costValueNative===undefined?undefined:item.costValueNative+op.amountCents+op.feeCents,active:true,name:op.name||item.name,type:op.assetType||item.type};
      continue;
    }
    if(op.kind!=='venda'){issues.push(`Operação de ${op.ticker} em ${op.date||'data não informada'}: tipo desconhecido; mantive as posições anteriores.`);continue;}
    if(!Number.isFinite(op.quantity)||op.quantity<=0||index<0||positions[index].quantity+1e-8<op.quantity){issues.push(`Venda de ${op.ticker} em ${op.date||'data não informada'}: quantidade excede a posição disponível; mantive as posições anteriores.`);continue;}
    const item=positions[index],fraction=op.quantity/item.quantity;
    positions[index]={...item,quantity:Math.max(0,item.quantity-op.quantity),currentValueBrl:Math.max(0,item.currentValueBrl-Math.round(item.currentValueBrl*fraction)),costValueBrl:Math.max(0,item.costValueBrl-Math.round(item.costValueBrl*fraction)),costValueNative:item.costValueNative===undefined?undefined:Math.max(0,item.costValueNative-Math.round(item.costValueNative*fraction)),active:item.quantity-op.quantity>1e-8};
  }
  for(const move of [...(data.investmentTransfers||[])].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))){
    if(data.balanceDate&&move.date<data.balanceDate)continue;
    const source=positions.find(item=>item.active&&sameAsset({broker:item.broker,accountId:item.accountId,ticker:item.ticker},{broker:move.fromBroker,accountId:move.fromAccountId,ticker:move.ticker}));
    if(!source||!Number.isFinite(move.quantity)||move.quantity<=0||source.quantity+1e-8<move.quantity){issues.push(`Portabilidade de ${move.ticker} em ${move.date||'data não informada'}: origem indisponível ou quantidade excedente; mantive as posições anteriores.`);continue;}
    const ratio=move.quantity/source.quantity;
    const moved={...source,id:`transfer:${move.id}`,quantity:move.quantity,currentValueBrl:Math.round(source.currentValueBrl*ratio),costValueBrl:Math.round(source.costValueBrl*ratio),costValueNative:source.costValueNative===undefined?undefined:Math.round(source.costValueNative*ratio),broker:move.toBroker,accountId:move.toAccountId,active:true};
    source.quantity=Math.max(0,source.quantity-move.quantity);source.currentValueBrl=Math.max(0,source.currentValueBrl-moved.currentValueBrl);source.costValueBrl=Math.max(0,source.costValueBrl-moved.costValueBrl);if(source.costValueNative!==undefined&&moved.costValueNative!==undefined)source.costValueNative=Math.max(0,source.costValueNative-moved.costValueNative);source.active=source.quantity>1e-8;
    const target=positions.find(item=>item.active&&sameAsset({broker:item.broker,accountId:item.accountId,ticker:item.ticker},{broker:moved.broker,accountId:moved.accountId,ticker:moved.ticker}));
    if(target){target.quantity+=moved.quantity;target.currentValueBrl+=moved.currentValueBrl;target.costValueBrl+=moved.costValueBrl;if(target.costValueNative!==undefined&&moved.costValueNative!==undefined)target.costValueNative+=moved.costValueNative;}
    else positions.push(moved);
  }
  return {positions,issues};
}

export function investmentReplayIssues(data:FinanceData):string[]{return replay(data,data.investmentOperations||[]).issues;}

export function saveInvestmentTransfer(data:FinanceData,input:Omit<InvestmentTransfer,'id'>):FinanceData{
  const transfer:InvestmentTransfer={...input,id:crypto.randomUUID(),ticker:input.ticker.trim().toLocaleUpperCase('pt-BR'),fromBroker:input.fromBroker.trim(),toBroker:input.toBroker.trim(),notes:input.notes?.trim()||undefined};
  if(!validDate(transfer.date))throw new Error('Informe uma data válida.');
  if(data.balanceDate&&transfer.date<data.balanceDate)throw new Error('Use uma data a partir do saldo-base do backup.');
  if(!transfer.ticker||!transfer.fromBroker||!transfer.toBroker||transfer.fromBroker===transfer.toBroker)throw new Error('Confira o ativo e as corretoras de origem e destino.');
  if(!Number.isFinite(transfer.quantity)||transfer.quantity<=0||Number(transfer.quantity.toFixed(8))!==transfer.quantity)throw new Error('Informe uma quantidade válida com até oito casas decimais.');
  const next=[...(data.investmentTransfers||[]),transfer];
  const before=replay(data,data.investmentOperations||[]),updated={...data,investmentTransfers:next,edited:true},after=replay(updated,data.investmentOperations||[]);
  if(after.issues.length>before.issues.length)throw new Error(after.issues.at(-1)||'Não foi possível validar a portabilidade.');
  return captureInvestmentHistory(updated);
}

export type InvestmentPosition=Investment&{quote?:InvestmentQuote;costValueNative?:number};
export function investmentPositions(data:FinanceData):InvestmentPosition[]{
  const quotes=new Map((data.investmentQuotes||[]).map(quote=>[quote.ticker.toLocaleUpperCase('pt-BR'),quote]));
  return replay(data,data.investmentOperations||[]).positions.filter(item=>item.active&&item.quantity>0).map(item=>{
    const quote=quotes.get(item.ticker.toLocaleUpperCase('pt-BR'));
    if(!quote)return item;
    if(quote.currency==='BRL'&&(!item.currency||item.currency==='BRL'))return {...item,currentValueBrl:Math.round(item.quantity*quote.price*100),quote};
    if(quote.currency==='USD'&&item.currency==='USD'&&quote.fxRateToBrl&&quote.fxRateToBrl>0)return {...item,currentValueBrl:Math.round(item.quantity*quote.price*quote.fxRateToBrl*100),quote};
    return item;
  });
}

export function investmentPerformance(item:Pick<Investment,'currentValueBrl'|'costValueBrl'>){
  const gainLossBrl=item.currentValueBrl-item.costValueBrl;
  const percent=item.costValueBrl>0?gainLossBrl/item.costValueBrl:undefined;
  const native=item as typeof item&{currency?:string;quantity?:number;quote?:InvestmentQuote;costValueNative?:number};
  if(native.currency==='USD'&&native.quote?.currency==='USD'&&native.costValueNative!==undefined){
    const gainLossNative=Math.round(native.quantity!*native.quote.price*100)-native.costValueNative;
    return {gainLossBrl,percent,nativeGainLoss:gainLossNative,nativePercent:native.costValueNative>0?gainLossNative/native.costValueNative:undefined};
  }
  return {gainLossBrl,percent};
}

function localDateKey(date=new Date()){
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}

export function captureInvestmentHistory(data:FinanceData,date=localDateKey()):FinanceData{
  const positions=investmentPositions(data);
  if(!positions.length||positions.some(position=>!position.quote))return data;
  const now=Date.now();
  if(positions.some(position=>!position.quote?.fetchedAt||!Number.isFinite(Date.parse(position.quote.fetchedAt))||now-Date.parse(position.quote.fetchedAt)>48*60*60*1000))return data;
  const point:InvestmentHistoryPoint={
    date,
    valueBrl:positions.reduce((sum,position)=>sum+position.currentValueBrl,0),
    costBrl:positions.reduce((sum,position)=>sum+position.costValueBrl,0),
    quotesAsOf:positions.map(position=>position.quote?.marketTime||position.quote?.fetchedAt||'').filter(Boolean).sort().at(-1)||'',
    assetCount:positions.length,
  };
  const previous=data.investmentHistory||[];
  const existing=previous.find(item=>item.date===date);
  if(existing&&existing.valueBrl===point.valueBrl&&existing.costBrl===point.costBrl&&existing.assetCount===point.assetCount)return data;
  const history=[...previous.filter(item=>item.date!==date),point].sort((a,b)=>a.date.localeCompare(b.date)).slice(-365);
  return {...data,investmentHistory:history,edited:true};
}

export function mergeInvestmentQuotes(data:FinanceData,updates:InvestmentQuote[]):FinanceData{
  const quotes=new Map((data.investmentQuotes||[]).map(quote=>[quote.ticker.toLocaleUpperCase('pt-BR'),quote]));
  for(const quote of updates){
    if(!quote.ticker.trim()||!Number.isFinite(quote.price)||quote.price<=0||!['BRL','USD'].includes(quote.currency)||!Number.isFinite(Date.parse(quote.fetchedAt))||(quote.currency==='USD'&&(!Number.isFinite(quote.fxRateToBrl)||quote.fxRateToBrl!<=0)))continue;
    quotes.set(quote.ticker.toLocaleUpperCase('pt-BR'),{...quote,source:quote.source||'automatic',ticker:quote.ticker.toLocaleUpperCase('pt-BR')});
  }
  return captureInvestmentHistory({...data,investmentQuotes:[...quotes.values()],edited:true});
}

export function saveManualInvestmentQuote(data:FinanceData,ticker:string,price:number,fxRateToBrl?:number):FinanceData{
  const normalized=ticker.trim().toLocaleUpperCase('pt-BR');
  const position=investmentPositions(data).find(item=>item.ticker.toLocaleUpperCase('pt-BR')===normalized);
  if(!position)throw new Error('Ativo não encontrado na carteira.');
  if(!Number.isFinite(price)||price<=0)throw new Error('Informe uma cotação maior que zero.');
  const currency=position.currency==='USD'?'USD':'BRL';
  if(currency==='USD'&&(!Number.isFinite(fxRateToBrl)||fxRateToBrl!<=0))throw new Error('Informe uma cotação válida do dólar em reais.');
  const now=new Date();
  const marketTime=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  return mergeInvestmentQuotes(data,[{ticker:normalized,price,currency,fxRateToBrl:currency==='USD'?fxRateToBrl:undefined,fetchedAt:now.toISOString(),marketTime,source:'manual'}]);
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
  const hasAvailableCashAccount=data.accounts.some(account=>!account.archived);
  if((hasAvailableCashAccount||hasLinkedInvestmentAccount)&&!operation.accountId)throw new Error('Escolha a conta que será movimentada por esta operação.');
  if(operation.accountId){
    const account=data.accounts.find(item=>item.id===operation.accountId);
    if(!account)throw new Error('A conta de investimentos selecionada não existe.');
    if(account.currency!==operation.currency)throw new Error(`A moeda da conta ${account.name} (${account.currency}) precisa ser igual à moeda da operação (${operation.currency}).`);
  }
  const next=[...current.filter(item=>item.id!==operation.id),operation];
  const before=replay(data,current),after=replay(data,next);
  if(after.issues.length>before.issues.length)throw new Error(after.issues.at(-1)||'Não foi possível validar a operação.');
  return captureInvestmentHistory({...data,accounts:accountsAfterCashOperation(data,previous?.cashApplied?previous:undefined,operation),investmentOperations:next,edited:true});
}

export function deleteInvestmentOperation(data:FinanceData,id:string):FinanceData{
  const next=(data.investmentOperations||[]).filter(item=>item.id!==id);
  replay(data,next);
  const previous=(data.investmentOperations||[]).find(item=>item.id===id);
  return captureInvestmentHistory({...data,accounts:accountsAfterCashOperation(data,previous?.cashApplied?previous:undefined,undefined),investmentOperations:next,edited:true});
}

export function investmentOperationBrl(operation:InvestmentOperation){
  const cashValue=operation.kind==='compra'?operation.amountCents+operation.feeCents:operation.amountCents-operation.feeCents;
  return brl(cashValue,operation.fxRateToBrl);
}
