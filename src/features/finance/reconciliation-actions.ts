import type {AccountReconciliation,FinanceData} from './finance-data';

export type AccountReconciliationInput = Omit<AccountReconciliation,'recordedAt'|'appBalanceCents'> & {recordedAt?:string};

export function parseStatementBalance(value:string):number {
  const normalized=value.trim();
  if(!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(normalized)) throw new Error('Informe o saldo do extrato usando vírgula nos centavos.');
  const [whole,fraction='']=normalized.replaceAll('.','').split(',');
  const cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  if(!Number.isSafeInteger(cents)||cents<0||cents>99999999999) throw new Error('Informe um saldo entre zero e 999.999.999,99.');
  return cents;
}

export function saveAccountReconciliation(data:FinanceData,input:AccountReconciliationInput):FinanceData {
  const account=data.accounts.find(item=>item.id===input.accountId);
  if(!account||account.archived) throw new Error('Escolha uma conta ativa para conferir.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(input.date)||new Date(input.date+'T12:00:00Z').toISOString().slice(0,10)!==input.date) throw new Error('Informe uma data válida para o extrato.');
  if(!Number.isSafeInteger(input.statementBalanceCents)||input.statementBalanceCents<0||input.statementBalanceCents>99999999999) throw new Error('O saldo do extrato é inválido.');
  if(!input.id||input.id.length>160) throw new Error('Não foi possível identificar a conferência.');
  const note=input.note.trim();
  if(note.length>240) throw new Error('A observação deve ter até 240 caracteres.');
  const existing=(data.accountReconciliations||[]).filter(record=>record.id!==input.id);
  const record:AccountReconciliation={...input,appBalanceCents:account.balance,note,recordedAt:input.recordedAt||new Date().toISOString()};
  return {...data,accountReconciliations:[...existing,record],edited:true};
}
