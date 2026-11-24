import type {ExpenseFrequency,ExpensePriority,ExpenseRecurring,FinanceData,Movement,Transfer} from './finance-data';
import {isInvoiceSettled,materializeRecurring,monthIndex,shiftMonth,suggestInvoiceMonth} from './card-actions';
import {isParentExpenseCategory,isReimbursableExpense,reimbursementClaims} from './reimbursements';
export type EntryInput = {id:string;type:'receita'|'despesa'|'transferencia';title:string;date:string;cents:number;accountId:string;toId:string;category:string;status:'pago'|'pendente';recurring?:boolean;recurrenceScope?:'one'|'future'|'all';recurringId?:string;occurrenceMonth?:string;expensePriority?:ExpensePriority;expenseFrequency?:ExpenseFrequency;reimbursable?:boolean;reimbursementOf?:string};
export type ExpenseScope='one'|'future';
const normalizeSeriesValue=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
type ExpenseSeriesCandidate={id:string;accountId:string;title:string;category:string;date:string;type:string;recurringId?:string};
export function legacyExpenseSeries(data:FinanceData,current:ExpenseSeriesCandidate):Movement[]{
  if(current.type!=='despesa'||current.recurringId)return [];
  const title=normalizeSeriesValue(current.title),category=normalizeSeriesValue(current.category);
  return data.movements.filter(item=>item.type==='despesa'&&!item.recurringId&&item.accountId===current.accountId&&normalizeSeriesValue(item.title)===title&&normalizeSeriesValue(item.category)===category);
}
export function isLegacyRecurringExpense(data:FinanceData,current:ExpenseSeriesCandidate):boolean{
  return new Set(legacyExpenseSeries(data,current).map(item=>item.date.slice(0,7))).size>=2;
}
export function maskAmount(value:string) {
  const digits=value.replace(/\D/g,'').replace(/^0+(?=\d)/,'');
  if(digits.length>11) throw new Error('O valor máximo é 999.999.999,99.');
  return digits ? new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(digits)/100) : '';
}
export type CardPurchaseInput={id:string;cardId:string;title:string;category:string;date:string;month:string;cents:number;installments:number;amountMode?:'total'|'installment';invoiceOverride?:boolean;recurring?:boolean;expensePriority?:ExpensePriority;expenseFrequency?:ExpenseFrequency;reimbursable?:boolean};
export function saveCardPurchase(data:FinanceData,input:CardPurchaseInput):FinanceData {
  if(!data.cards.some(c=>c.id===input.cardId&&c.active))throw new Error('Escolha um cartão ativo.');
  const title=input.title.trim();
  if(!title||title.length>160)throw new Error('Informe uma descrição de até 160 caracteres.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(input.date)||new Date(input.date+'T12:00:00Z').toISOString().slice(0,10)!==input.date)throw new Error('Informe uma data válida.');
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month)||input.month<input.date.slice(0,7))throw new Error('A primeira fatura deve ser no mês da compra ou depois.');
  if(!Number.isInteger(input.installments)||input.installments<1||input.installments>120)throw new Error('Escolha de 1 a 120 parcelas.');
  if(!Number.isSafeInteger(input.cents)||input.cents<(input.amountMode==='installment'||input.recurring?1:input.installments)||input.cents>99999999999)throw new Error('O valor total deve permitir parcelas de pelo menos um centavo.');
  const reimbursable=Boolean(input.reimbursable||isParentExpenseCategory(input.category));
  if(data.charges.some(c=>c.id.startsWith(`${input.id}-`)))throw new Error('Esta compra já foi registrada.');
  if(input.invoiceOverride&&isInvoiceSettled(data,input.cardId,input.month))throw new Error('Essa fatura já está paga. Escolha outra fatura.');
  if(!input.invoiceOverride){
    const earliest=suggestInvoiceMonth(data,input.cardId,input.date);
    if(input.month<earliest)throw new Error('Esta fatura já está fechada ou paga. A primeira fatura disponível é '+earliest+'.');
  }
  if(input.recurring){
    if((data.cardRecurring||[]).some(p=>p.id===input.id))throw new Error('Esta recorrência já foi registrada.');
    const laterMonths = new Set(data.charges.filter(charge => charge.cardId === input.cardId && charge.month > input.month).map(charge => charge.month));
    const skippedMonths = [...laterMonths].filter(month => isInvoiceSettled(data,input.cardId,month));
    return materializeRecurring({...data,edited:true,cardRecurring:[...(data.cardRecurring||[]),{id:input.id,cardId:input.cardId,title,category:input.category.trim()||'Sem categoria',cents:input.cents,startMonth:input.month,startDate:input.date,skippedMonths,recordedAt:new Date().toISOString(),expensePriority:input.expensePriority,expenseFrequency:'fixed',reimbursable}]},shiftMonth(input.month,11));
  }
  const total=input.amountMode==='installment'?input.cents*input.installments:input.cents;
  if(!Number.isSafeInteger(total)||total>99999999999)throw new Error('O total da compra excede o limite suportado.');
  const [year,month]=input.month.split('-').map(Number),base=Math.floor(total/input.installments),remainder=total%input.installments;
  const charges=Array.from({length:input.installments},(_,i)=>{
    const index=year*12+month-1+i;
    return {id:`${input.id}-${i+1}`,recordedAt:new Date().toISOString(),purchaseId:input.id,cardId:input.cardId,title,category:input.category.trim()||'Sem categoria',date:input.date,month:`${Math.floor(index/12)}-${String(index%12+1).padStart(2,'0')}`,installment:i+1,installments:input.installments,cents:base+(i<remainder?1:0),status:'aberta' as const,expensePriority:input.expensePriority,expenseFrequency:input.expenseFrequency,reimbursable};
  });
  if(input.invoiceOverride&&charges.slice(1).some(charge=>isInvoiceSettled(data,input.cardId,charge.month))){
    throw new Error('Uma das parcelas cairia em uma fatura já paga. Escolha outra primeira fatura.');
  }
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
  if(input.reimbursementOf&&input.type!=='receita')throw new Error('Um reembolso precisa ser lançado como receita vinculada à despesa reembolsável.');
  if(input.type==='receita'&&input.reimbursementOf){const claim=reimbursementClaims(data,{currency:account.currency,excludeMovementId:input.id}).find(item=>item.key===input.reimbursementOf);if(!claim)throw new Error('A despesa selecionada não está disponível para reembolso.');if(input.cents>claim.available)throw new Error(`O valor excede o saldo a receber desta despesa (${(claim.available/100).toLocaleString('pt-BR',{minimumFractionDigits:2})}).`);}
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
  if(oldMovement&&isReimbursableExpense(oldMovement)&&!(input.type==='despesa'&&(input.reimbursable||isParentExpenseCategory(input.category)))&&data.movements.some(item=>item.reimbursementOf===`movement:${oldMovement.id}`))throw new Error('Esta despesa tem reembolsos vinculados. Mantenha-a marcada como reembolsável ou desvincule os recebimentos primeiro.');
  if(oldMovement)affect(oldMovement,-1);if(oldTransfer)affect(oldTransfer,-1);
  const movements=data.movements.filter(m=>m.id!==input.id), transfers=data.transfers.filter(t=>t.id!==input.id);
  if(input.type==='transferencia'){
    const transfer:Transfer={id:input.id,fromId:input.accountId,toId:input.toId,title,date:input.date,cents:input.cents,status:input.status};
    transfers.push(transfer);affect(transfer,1);
  }else{
    const category=input.category.trim()||'Sem categoria';
    const movement:Movement={id:input.id,accountId:input.accountId,title,date:input.date,cents:input.cents,type:input.type,status:input.status,category,recordedAt:new Date().toISOString(),recurringId:oldMovement?.recurringId,occurrenceMonth:oldMovement?.occurrenceMonth,expensePriority:input.type==='despesa'?input.expensePriority:undefined,expenseFrequency:input.type==='despesa'?input.expenseFrequency:undefined,reimbursable:input.type==='despesa'&&Boolean(input.reimbursable||isParentExpenseCategory(category)),reimbursementOf:input.type==='receita'?input.reimbursementOf:undefined};
    movements.push(movement);affect(movement,1);
  }
  const accounts=data.accounts.map(a=>{const balance=a.balance+(deltas.get(a.id)||0);if(!Number.isSafeInteger(balance))throw new Error('O saldo excede o limite suportado.');return {...a,balance};});
  return {...data,accounts,movements,transfers,edited:true};
}

export function materializeExpenseRecurring(data:FinanceData,through:string):FinanceData{
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(through))return data;
  const movements=[...data.movements],ids=new Set(movements.map(item=>item.id));
  for(const plan of data.expenseRecurring||[]){
    const end=plan.endMonth&&plan.endMonth<through?plan.endMonth:through;
    const count=monthIndex(end)-monthIndex(plan.startMonth)+1,first=Math.max(0,count-1200);
    for(let i=first;i<count;i++){
      const month=shiftMonth(plan.startMonth,i),id=`${plan.id}:${month}`;
      if(plan.skippedMonths.includes(month)||movements.some(item=>item.recurringId===plan.id&&item.occurrenceMonth===month)||ids.has(id))continue;
      const dateMonth=shiftMonth(plan.startDate.slice(0,7),i),[year,n]=dateMonth.split('-').map(Number);
      const day=Math.min(Number(plan.startDate.slice(8)),new Date(Date.UTC(year,n,0)).getUTCDate());
    movements.push({id,accountId:plan.accountId,title:plan.title,category:plan.category,date:`${dateMonth}-${String(day).padStart(2,'0')}`,cents:plan.cents,type:'despesa',status:month===plan.startMonth?plan.firstStatus:'pendente',recurringId:plan.id,occurrenceMonth:month,recordedAt:plan.recordedAt,expensePriority:plan.expensePriority,expenseFrequency:plan.expenseFrequency,reimbursable:plan.reimbursable||isParentExpenseCategory(plan.category)});ids.add(id);
    }
  }
  return movements.length===data.movements.length?data:{...data,movements};
}

export function createRecurringExpense(data:FinanceData,input:EntryInput):FinanceData{
  if(input.type!=='despesa')throw new Error('A recorrência mensal está disponível para despesas.');
  const id=input.recurringId||`expense:${input.id}`;
  if((data.expenseRecurring||[]).some(plan=>plan.id===id))throw new Error('Esta recorrência já foi registrada.');
  const month=input.date.slice(0,7),category=input.category.trim()||'Sem categoria',recordedAt=new Date().toISOString();
  const base=saveEntry(data,{...input,recurring:false,recurrenceScope:undefined,recurringId:undefined,occurrenceMonth:undefined});
  const reimbursable=Boolean(input.reimbursable||isParentExpenseCategory(category));
  const plan:ExpenseRecurring={id,accountId:input.accountId,title:input.title.trim(),category,cents:input.cents,startMonth:month,startDate:input.date,skippedMonths:[],firstStatus:input.status,recordedAt,expensePriority:input.expensePriority,expenseFrequency:'fixed',reimbursable};
  const linked={...base,movements:base.movements.map(item=>item.id===input.id?{...item,recurringId:id,occurrenceMonth:month,reimbursable}:item),expenseRecurring:[...(base.expenseRecurring||[]),plan]};
  return materializeExpenseRecurring(linked,shiftMonth(month,11));
}

export function editRecurringExpense(data:FinanceData,input:EntryInput,scope:Exclude<ExpenseScope,'one'>|'all'):FinanceData{
  const current=data.movements.find(item=>item.id===input.id);
  if(!current?.recurringId||!current.occurrenceMonth)throw new Error('Não foi possível localizar a série mensal desta despesa.');
  const plan=data.expenseRecurring?.find(item=>item.id===current.recurringId);
  if(!plan)throw new Error('A série mensal desta despesa não está disponível.');
  if(input.type!=='despesa')throw new Error('A série recorrente contém despesas.');
  if(!input.title.trim()||input.title.trim().length>160||!/^\d{4}-\d{2}-\d{2}$/.test(input.date)||new Date(input.date+'T12:00:00Z').toISOString().slice(0,10)!==input.date||!Number.isSafeInteger(input.cents)||input.cents<=0||input.cents>99999999999)throw new Error('Revise a descrição, a data e o valor da despesa.');
  const account=data.accounts.find(item=>item.id===input.accountId);
  if(!account)throw new Error('Escolha uma conta.');
  saveEntry(data,{...input,recurring:false,recurrenceScope:undefined});
  const targets=data.movements.filter(item=>item.recurringId===plan.id&&Boolean(item.occurrenceMonth)&&(scope==='all'||item.occurrenceMonth!>=current.occurrenceMonth!));
  if(!targets.some(item=>item.id===current.id))throw new Error('Não há ocorrências futuras disponíveis para atualizar.');
  const day=Number(input.date.slice(8)),category=input.category.trim()||'Sem categoria',title=input.title.trim(),deltas=new Map<string,number>();
  const addDelta=(id:string,value:number)=>deltas.set(id,(deltas.get(id)||0)+value);
  const updated=targets.map(item=>{
    const month=item.occurrenceMonth!,dateMonth=month;
    const [year,n]=dateMonth.split('-').map(Number),clampedDay=Math.min(day,new Date(Date.UTC(year,n,0)).getUTCDate());
    if(item.status==='pago'){
      addDelta(item.accountId,item.cents);
      addDelta(input.accountId,-input.cents);
    }
    return {...item,accountId:input.accountId,title,cents:input.cents,category,date:`${dateMonth}-${String(clampedDay).padStart(2,'0')}`,recordedAt:new Date().toISOString(),expensePriority:input.expensePriority,expenseFrequency:'fixed' as const,reimbursable:Boolean(input.reimbursable||isParentExpenseCategory(category))};
  });
  const updatedIds=new Set(updated.map(item=>item.id));
  const accounts=data.accounts.map(item=>{const balance=item.balance+(deltas.get(item.id)||0);if(!Number.isSafeInteger(balance))throw new Error('O saldo excede o limite suportado.');return {...item,balance};});
  const nextPlan={...plan,accountId:input.accountId,title,cents:input.cents,category,startDate:`${plan.startMonth}-${String(day).padStart(2,'0')}`,recordedAt:new Date().toISOString(),expensePriority:input.expensePriority,expenseFrequency:'fixed' as const,reimbursable:Boolean(input.reimbursable||isParentExpenseCategory(category))};
  return {...data,accounts,movements:data.movements.map(item=>updatedIds.has(item.id)?updated.find(value=>value.id===item.id)!:item),expenseRecurring:(data.expenseRecurring||[]).map(item=>item.id===plan.id?nextPlan:item),edited:true};
}

export function editLegacyRecurringExpense(data:FinanceData,input:EntryInput,scope:'future'|'all'='future'):FinanceData{
  const current=data.movements.find(item=>item.id===input.id);
  if(!current||!isLegacyRecurringExpense(data,current))throw new Error('Não foi possível identificar uma série mensal para esta despesa.');
  if(input.type!=='despesa'||!input.title.trim()||input.title.trim().length>160||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(input.date)||new Date(input.date+'T12:00:00Z').toISOString().slice(0,10)!==input.date||!Number.isSafeInteger(input.cents)||input.cents<=0||input.cents>99999999999)throw new Error('Revise a descrição, a data e o valor da despesa.');
  if(!data.accounts.some(item=>item.id===input.accountId))throw new Error('Escolha uma conta.');
  const series=legacyExpenseSeries(data,current).sort((a,b)=>a.date.localeCompare(b.date)),targets=scope==='all'?series:series.filter(item=>item.date.slice(0,7)>=current.date.slice(0,7));
  if(!targets.some(item=>item.id===current.id))throw new Error('Não há ocorrências atuais ou futuras para atualizar.');
  const linkedIds=new Set(targets.map(item=>item.id));
  if(data.invoiceLinks?.some(link=>link.movementIds.some(id=>linkedIds.has(id))))throw new Error('Desvincule os pagamentos selecionados em Faturas antes de editar.');
  const day=Number(input.date.slice(8)),deltas=new Map<string,number>();
  const addDelta=(id:string,value:number)=>deltas.set(id,(deltas.get(id)||0)+value);
  const recurringId=`expense:${current.id}`;
  if((data.expenseRecurring||[]).some(plan=>plan.id===recurringId))throw new Error('Esta despesa já possui uma série mensal vinculada. Atualize a recorrência pelo lançamento correspondente.');
  const startMonth=scope==='all'?series[0].date.slice(0,7):current.date.slice(0,7);
  const updated=targets.map(item=>{
    const month=item.date.slice(0,7),[year,n]=month.split('-').map(Number),clampedDay=Math.min(day,new Date(Date.UTC(year,n,0)).getUTCDate());
    if(item.status==='pago'){addDelta(item.accountId,item.cents);addDelta(input.accountId,-input.cents);}
    const category=input.category.trim()||'Sem categoria';
    return {...item,accountId:input.accountId,title:input.title.trim(),category,cents:input.cents,date:month===current.date.slice(0,7)?input.date:`${month}-${String(clampedDay).padStart(2,'0')}`,recurringId,occurrenceMonth:month,recordedAt:new Date().toISOString(),expensePriority:input.expensePriority,expenseFrequency:'fixed' as const,reimbursable:Boolean(input.reimbursable||isParentExpenseCategory(category))};
  });
  const updatedById=new Map(updated.map(item=>[item.id,item]));
  const accounts=data.accounts.map(item=>{const balance=item.balance+(deltas.get(item.id)||0);if(!Number.isSafeInteger(balance))throw new Error('O saldo excede o limite suportado.');return {...item,balance};});
  const planCategory=input.category.trim()||'Sem categoria';
  const endMonth=current.date.slice(0,7);
  const skippedMonths=scope==='all'?Array.from({length:monthIndex(endMonth)-monthIndex(startMonth)},(_,index)=>shiftMonth(startMonth,index)).filter(month=>!targets.some(item=>item.date.slice(0,7)===month)):[];
  const firstOccurrence=targets.find(item=>item.date.slice(0,7)===startMonth)||current;
  const startDay=Math.min(Number(input.date.slice(8)),new Date(Date.UTC(Number(startMonth.slice(0,4)),Number(startMonth.slice(5,7)),0)).getUTCDate());
  const plan={id:recurringId,accountId:input.accountId,title:input.title.trim(),category:planCategory,cents:input.cents,startMonth,startDate:`${startMonth}-${String(startDay).padStart(2,'0')}`,skippedMonths,firstStatus:firstOccurrence.status,recordedAt:new Date().toISOString(),expensePriority:input.expensePriority,expenseFrequency:'fixed' as const,reimbursable:Boolean(input.reimbursable||isParentExpenseCategory(planCategory))};
  return materializeExpenseRecurring({...data,accounts,movements:data.movements.map(item=>updatedById.get(item.id)||item),expenseRecurring:[...(data.expenseRecurring||[]),plan],edited:true},shiftMonth(current.date.slice(0,7),11));
}

export function removeEntry(data: FinanceData, id: string, scope: ExpenseScope = 'one'): FinanceData {
  const movement = data.movements.find(m => m.id === id);
  const transfer = data.transfers.find(t => t.id === id);
  if (!movement && !transfer) throw new Error('Esse lançamento já não está disponível.');
  const targets=movement?.recurringId&&scope==='future'&&movement.occurrenceMonth
    ?data.movements.filter(item=>item.recurringId===movement.recurringId&&Boolean(item.occurrenceMonth)&&item.occurrenceMonth!>=movement.occurrenceMonth!)
    :movement&&scope==='future'&&isLegacyRecurringExpense(data,movement)
      ?legacyExpenseSeries(data,movement).filter(item=>item.date.slice(0,7)>=movement.date.slice(0,7))
    :movement?[movement]:[];
  const targetIds=new Set(targets.map(item=>item.id));
  if(targets.some(item=>isReimbursableExpense(item)&&data.movements.some(movement=>movement.reimbursementOf===`movement:${item.id}`)))throw new Error('Há reembolsos vinculados a esta despesa. Exclua ou desvincule os recebimentos antes.');
  if (data.invoiceLinks?.some(link => link.movementIds.some(movementId=>targetIds.has(movementId)||movementId===id))) throw new Error('Desvincule este pagamento em Faturas antes de excluir. A despesa será preservada.');
  const accounts = data.accounts.map(account => {
    let delta = targets.filter(item=>item.status==='pago'&&item.accountId===account.id).reduce((sum,item)=>sum+(item.type==='receita'?-item.cents:item.cents),0);
    if (transfer && transfer.status === 'pago') {
      if (transfer.fromId === account.id) delta += transfer.cents;
      if (transfer.toId === account.id) delta -= transfer.cents;
    }
    return { ...account, balance: account.balance + delta };
  });
  const expenseRecurring=movement?.recurringId&&movement.occurrenceMonth?(data.expenseRecurring||[]).map(item=>{
    if(item.id!==movement.recurringId)return item;
    if(scope==='future'){
      const previous=shiftMonth(movement.occurrenceMonth!,-1);
      return {...item,endMonth:item.endMonth&&item.endMonth<previous?item.endMonth:previous};
    }
    return item.skippedMonths.includes(movement.occurrenceMonth!)?item:{...item,skippedMonths:[...item.skippedMonths,movement.occurrenceMonth!]};
  }):data.expenseRecurring;
  return { ...data, accounts, movements: data.movements.filter(item => !targetIds.has(item.id)&&item.id!==id), transfers: data.transfers.filter(item => item.id !== id), expenseRecurring, edited: true };
}
