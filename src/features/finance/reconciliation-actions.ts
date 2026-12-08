import type {AccountReconciliation,FinanceData,StatementImport} from './finance-data';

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

export type ParsedStatementLine={date:string;description:string;signedCents:number};
export type StatementCandidate={id:string;kind:'movement'|'transfer';date:string;description:string;signedCents:number};

function csvRows(text:string,delimiter:string):string[][]{
  const rows:string[][]=[];let row:string[]=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){
    const char=text[i];
    if(char==='"'&&quoted&&text[i+1]==='"'){field+='"';i++;continue;}
    if(char==='"'){quoted=!quoted;continue;}
    if(char===delimiter&&!quoted){row.push(field.trim());field='';continue;}
    if((char==='\n'||char==='\r')&&!quoted){if(char==='\r'&&text[i+1]==='\n')i++;row.push(field.trim());field='';if(row.some(cell=>cell!==''))rows.push(row);row=[];continue;}
    field+=char;
  }
  if(quoted)throw new Error('O CSV tem aspas sem fechamento.');
  row.push(field.trim());if(row.some(cell=>cell!==''))rows.push(row);
  return rows;
}
function headerKey(value:string){return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g,' ').trim();}
export function isStatementBalanceLine(value:string){return /^saldo\s+(?:do dia|anterior|final|em conta|disponivel|bloqueado|parcial)\b/.test(headerKey(value));}
function parseStatementDate(value:string):string{
  const input=value.trim();let result='';
  if(/^\d{4}-\d{2}-\d{2}$/.test(input))result=input;
  else {const match=input.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);if(match)result=`${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}`;}
  if(!result||new Date(result+'T12:00:00Z').toISOString().slice(0,10)!==result)throw new Error('A data precisa estar em DD/MM/AAAA ou AAAA-MM-DD.');
  return result;
}
function parseStatementAmount(value:string):number{
  let input=value.trim().replace(/^R\$\s*/i,'').replace(/\s/g,'');
  const negative=input.startsWith('-')||input.startsWith('(')&&input.endsWith(')');input=input.replace(/[()\-+]/g,'');
  if(!input||!/^[\d.,]+$/.test(input))throw new Error('Há um valor de extrato inválido.');
  if(input.includes(',')&&input.includes('.'))input=input.lastIndexOf(',')>input.lastIndexOf('.')?input.replaceAll('.','').replace(',','.'):input.replaceAll(',','');
  else if(input.includes(','))input=input.replace(',','.');
  const number=Number(input);const cents=Math.round(number*100);
  if(!Number.isFinite(number)||!Number.isSafeInteger(cents)||cents<=0||cents>999999999999)throw new Error('O valor do extrato deve ser maior que zero e ter até duas casas decimais.');
  return negative?-cents:cents;
}
function amountDirection(value:string){const key=headerKey(value);if(/^(d|debito|debit|saida|saque)$/.test(key))return -1;if(/^(c|credito|credit|entrada|deposito)$/.test(key))return 1;return 0;}

export function parseStatementCsv(raw:string):ParsedStatementLine[]{
  const content=raw.replace(/^\uFEFF/,'').trim();
  if(!content)throw new Error('O arquivo está vazio.');
  if(content.length>5_000_000)throw new Error('O CSV deve ter até 5 MB.');
  const firstLine=content.split(/\r?\n/,1)[0];let quoted=false,counts={',':0,';':0,'\t':0};
  for(let i=0;i<firstLine.length;i++){if(firstLine[i]==='"')quoted=!quoted;else if(!quoted&&firstLine[i] in counts)counts[firstLine[i] as ','|';'|'\t']++;}
  const delimiter=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0][0];
  const rows=csvRows(content,delimiter);if(rows.length<2)throw new Error('O CSV precisa ter um cabeçalho e pelo menos um lançamento.');
  const headers=rows[0].map(headerKey);
  const find=(...names:string[])=>headers.findIndex(header=>names.includes(header));
  const dateIndex=find('data','date','data lancamento','data da transacao','transaction date');
  const descriptionIndex=find('descricao','historico','description','memo','detalhe','lancamento','title');
  const amountIndex=find('valor','amount','valor transacao','transaction amount','montante')>=0?find('valor','amount','valor transacao','transaction amount','montante'):headers.findIndex(header=>header.startsWith('valor ')||header.startsWith('amount '));
  const debitIndex=find('debito','debit','saidas')>=0?find('debito','debit','saidas'):headers.findIndex(header=>header.startsWith('debito ')||header.startsWith('debit '));
  const creditIndex=find('credito','credit','entradas')>=0?find('credito','credit','entradas'):headers.findIndex(header=>header.startsWith('credito ')||header.startsWith('credit '));
  const typeIndex=find('tipo','type','natureza','operacao');
  if(dateIndex<0||descriptionIndex<0||(amountIndex<0&&debitIndex<0&&creditIndex<0))throw new Error('Use colunas de Data, Descrição e Valor (ou Débito e Crédito).');
  const parsed:ParsedStatementLine[]=[];
  for(let index=1;index<rows.length;index++){
    const row=rows[index];const dateValue=row[dateIndex]||'';const description=(row[descriptionIndex]||'').trim();
    if(!dateValue&&!description)continue;
    try{
      const date=parseStatementDate(dateValue);if(!description)throw new Error('Informe uma descrição.');
      if(isStatementBalanceLine(description))continue;
      let signedCents=0;
      if(debitIndex>=0||creditIndex>=0){const debit=debitIndex>=0?(row[debitIndex]||'').trim():'';const credit=creditIndex>=0?(row[creditIndex]||'').trim():'';if(debit)signedCents=-Math.abs(parseStatementAmount(debit));else if(credit)signedCents=Math.abs(parseStatementAmount(credit));else if(amountIndex>=0)signedCents=parseStatementAmount(row[amountIndex]||'');}
      else {signedCents=parseStatementAmount(row[amountIndex]||'');const direction=typeIndex>=0?amountDirection(row[typeIndex]||''):0;if(direction)signedCents=Math.abs(signedCents)*direction;}
      if(!signedCents)throw new Error('Informe um valor diferente de zero.');
      parsed.push({date,description,signedCents});
    }catch(error){throw new Error(`Linha ${index+1}: ${error instanceof Error?error.message:'dados inválidos'}`);}
  }
  if(!parsed.length)throw new Error('Nenhum lançamento válido foi encontrado no CSV.');
  if(parsed.length>5000)throw new Error('O CSV pode conter até 5.000 lançamentos por vez.');
  return parsed;
}

const statementDatePattern=/\b(\d{1,2}[/.-]\d{1,2}[/.-]\d{4}|\d{4}-\d{2}-\d{2})\b/;
const statementMoneyPattern=/(?:R\$\s*)?[+-]?\(?\d{1,3}(?:\.\d{3})*(?:,\d{2})\)?|(?:R\$\s*)?[+-]?\(?\d+(?:,\d{2})\)?/g;
const statementDebitPattern=/\b(debito|d[eé]bito|sa[ií]da|saque|compra|pagamento|tarifa|enviado|enviada|transfer[eê]ncia enviada)\b/i;
const statementCreditPattern=/\b(cr[eé]dito|entrada|dep[oó]sito|recebido|recebida|sal[aá]rio|estorno|transfer[eê]ncia recebida)\b/i;

export function parseStatementPdfText(raw:string):ParsedStatementLine[]{
  const text=raw.replaceAll(String.fromCharCode(0),' ').replaceAll(String.fromCharCode(9),' ').replace(/ +/g,' ').trim();
  if(!text)throw new Error('O PDF não contém texto selecionável. Envie um PDF digital ou um extrato CSV.');
  if(text.length>5_000_000)throw new Error('O texto do PDF ultrapassa o limite de 5 MB.');
  const rows:string[]=[];let active='';
  for(const line of text.split(/\r?\n/).map(value=>value.trim()).filter(Boolean)){
    if(statementDatePattern.test(line)){if(active)rows.push(active);active=line;}
    else if(active&&!/^(saldo (?:anterior|final|do dia)|total|p[aá]gina \d+)/i.test(line))active+=` ${line}`;
  }
  if(active)rows.push(active);
  const parsed:ParsedStatementLine[]=[];
  for(const row of rows){
    const dateMatch=row.match(statementDatePattern);if(!dateMatch)continue;
    const amountMatches=[...row.matchAll(statementMoneyPattern)];if(!amountMatches.length)continue;
    const amounts=amountMatches.map(match=>({text:match[0],index:match.index||0}));
    // Extratos com coluna de saldo costumam trazer o valor da operação antes do saldo final.
    const amount=amounts.length>1?amounts.at(-2)!:amounts.at(-1)!;
    const description=row.slice((dateMatch.index||0)+dateMatch[0].length,amount.index).replace(/[|•·-]+$/g,'').trim();
    if(!description||/^(data|descri[cç][aã]o|hist[oó]rico|lan[cç]amento)$/i.test(description))continue;
    if(isStatementBalanceLine(description))continue;
    try{
      let signedCents=parseStatementAmount(amount.text);
      const context=description.toLocaleLowerCase('pt-BR');
      if(statementDebitPattern.test(context))signedCents=-Math.abs(signedCents);
      else if(statementCreditPattern.test(context))signedCents=Math.abs(signedCents);
      parsed.push({date:parseStatementDate(dateMatch[0]),description:description.slice(0,240),signedCents});
    }catch{/* títulos, saldos e textos que não correspondem a lançamentos são ignorados */}
  }
  if(!parsed.length)throw new Error('Não encontrei linhas de movimentação reconhecíveis neste PDF. Use um extrato digital com data, descrição e valor, ou importe um CSV.');
  if(parsed.length>5000)throw new Error('O PDF pode conter até 5.000 lançamentos por vez.');
  return parsed;
}

function fingerprint(raw:string){let hash=2166136261;for(let i=0;i<raw.length;i++){hash^=raw.charCodeAt(i);hash=Math.imul(hash,16777619);}return (hash>>>0).toString(16).padStart(8,'0');}
function targetKey(candidate:StatementCandidate){return `${candidate.kind}:${candidate.id}`;}
function matchedKeys(data:FinanceData){return new Set((data.statementImports||[]).flatMap(batch=>batch.rows.flatMap(line=>line.matchedMovementId?[`movement:${line.matchedMovementId}`]:line.matchedTransferId?[`transfer:${line.matchedTransferId}`]:[])));}
export function statementCandidates(data:FinanceData,accountId:string,line:ParsedStatementLine,excludeLineId?:string):StatementCandidate[]{
  const used=matchedKeys(data);if(excludeLineId){for(const batch of data.statementImports||[])for(const row of batch.rows)if(row.id===excludeLineId){if(row.matchedMovementId)used.delete(`movement:${row.matchedMovementId}`);if(row.matchedTransferId)used.delete(`transfer:${row.matchedTransferId}`);}}
  const candidate:StatementCandidate[]=[
    ...data.movements.filter(item=>item.accountId===accountId&&item.status==='pago').map(item=>({id:item.id,kind:'movement' as const,date:item.date,description:item.title,signedCents:item.type==='receita'?item.cents:-item.cents})),
    ...data.transfers.filter(item=>item.status==='pago').flatMap(item=>item.fromId===accountId?[{id:item.id,kind:'transfer' as const,date:item.date,description:item.title,signedCents:-item.cents}]:item.toId===accountId?[{id:item.id,kind:'transfer' as const,date:item.date,description:item.title,signedCents:item.cents}]:[]),
  ];
  const base=Date.parse(line.date+'T12:00:00Z');
  return candidate.filter(item=>!used.has(targetKey(item))&&(Math.abs(Date.parse(item.date+'T12:00:00Z')-base)<=3*86400000||item.signedCents===line.signedCents))
    .sort((a,b)=>Number(b.signedCents===line.signedCents&&b.date===line.date)-Number(a.signedCents===line.signedCents&&a.date===line.date)||Math.abs(Date.parse(a.date+'T12:00:00Z')-base)-Math.abs(Date.parse(b.date+'T12:00:00Z')-base))
    .slice(0,30);
}
export function importStatement(data:FinanceData,input:{accountId:string;sourceName:string;raw:string;lines:ParsedStatementLine[];id:string;rowIds:string[];importedAt?:string}):FinanceData{
  const account=data.accounts.find(item=>item.id===input.accountId&&!item.archived);if(!account)throw new Error('Escolha uma conta ativa para importar o extrato.');
  if(!input.raw||input.raw.length>5_000_000||!input.lines.length||input.lines.length>5000||input.rowIds.length!==input.lines.length)throw new Error('O arquivo do extrato está vazio ou ultrapassa o limite de 5.000 linhas.');
  const key=fingerprint(input.raw);if((data.statementImports||[]).some(batch=>batch.accountId===account.id&&batch.fingerprint===key))throw new Error('Este mesmo arquivo já foi importado para esta conta.');
  const imported:StatementImport={id:input.id,accountId:account.id,sourceName:input.sourceName.slice(0,200)||'Extrato CSV',fingerprint:key,importedAt:input.importedAt||new Date().toISOString(),startDate:input.lines.map(line=>line.date).sort()[0],endDate:input.lines.map(line=>line.date).sort().at(-1)!,rows:[]};
  const next={...data,statementImports:[...(data.statementImports||[]),imported],edited:true};
  imported.rows=input.lines.map((line,index)=>({id:input.rowIds[index],...line}));
  const reserved=matchedKeys(next);
  imported.rows=imported.rows.map(line=>{
    const found=statementCandidates(next,account.id,line,line.id).filter(candidate=>candidate.signedCents===line.signedCents&&candidate.date===line.date&&!reserved.has(targetKey(candidate)));
    if(found.length!==1)return line;
    const target=found[0];reserved.add(targetKey(target));return target.kind==='movement'?{...line,matchedMovementId:target.id}:{...line,matchedTransferId:target.id};
  });
  return {...next,statementImports:[...(data.statementImports||[]),imported]};
}
export function linkStatementLine(data:FinanceData,importId:string,lineId:string,target:StatementCandidate):FinanceData{
  const batches=data.statementImports||[];const batch=batches.find(item=>item.id===importId);const line=batch?.rows.find(item=>item.id===lineId);
  if(!batch||!line)throw new Error('Este item do extrato não está mais disponível.');
  if(matchedKeys(data).has(targetKey(target)))throw new Error('Esse lançamento já está vinculado a outro item do extrato.');
  const valid=statementCandidates(data,batch.accountId,line,lineId).some(item=>targetKey(item)===targetKey(target));
  if(!valid)throw new Error('Escolha um lançamento pago da mesma conta e próximo da data do extrato.');
  return {...data,statementImports:batches.map(item=>item.id!==batch.id?item:{...item,rows:item.rows.map(row=>row.id!==lineId?row:target.kind==='movement'?{...row,matchedMovementId:target.id,matchedTransferId:undefined}:{...row,matchedMovementId:undefined,matchedTransferId:target.id})}),edited:true};
}
export function unlinkStatementLine(data:FinanceData,importId:string,lineId:string):FinanceData{
  return {...data,statementImports:(data.statementImports||[]).map(batch=>batch.id!==importId?batch:{...batch,rows:batch.rows.map(line=>line.id!==lineId?line:{...line,matchedMovementId:undefined,matchedTransferId:undefined})}),edited:true};
}
export function removeStatementImport(data:FinanceData,importId:string):FinanceData{
  return {...data,statementImports:(data.statementImports||[]).filter(batch=>batch.id!==importId),edited:true};
}
export function importUnmatchedStatementLines(data:FinanceData,importId:string,categories:Record<string,string>):{data:FinanceData;imported:number;alreadyInTuudo:number}{
  const batch=(data.statementImports||[]).find(item=>item.id===importId);if(!batch)throw new Error('O extrato não está mais disponível.');
  if(!data.accounts.some(item=>item.id===batch.accountId))throw new Error('A conta do extrato não está mais disponível.');
  const linked=new Set<string>();for(const other of data.statementImports||[])for(const row of other.rows){if(row.matchedMovementId)linked.add(`movement:${row.matchedMovementId}`);if(row.matchedTransferId)linked.add(`transfer:${row.matchedTransferId}`);}
  const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g,' ').trim();
  const movements=[...data.movements];let imported=0,alreadyInTuudo=0;
  const rows=batch.rows.map(line=>{if(line.matchedMovementId||line.matchedTransferId||isStatementBalanceLine(line.description))return line;
    const description=normalize(line.description);const existing=movements.find(item=>!linked.has(`movement:${item.id}`)&&item.accountId===batch.accountId&&item.status==='pago'&&item.date===line.date&&item.cents===Math.abs(line.signedCents)&&item.type===(line.signedCents>=0?'receita':'despesa')&&normalize(item.title)===description);
    if(existing){linked.add(`movement:${existing.id}`);alreadyInTuudo++;return {...line,matchedMovementId:existing.id};}
    const title=line.description.trim().slice(0,160)||'Lançamento importado do extrato';const category=(categories[line.id]||'Sem categoria').trim().slice(0,100)||'Sem categoria';
    const movement={id:crypto.randomUUID(),accountId:batch.accountId,category,title,date:line.date,cents:Math.abs(line.signedCents),type:line.signedCents>=0?'receita' as const:'despesa' as const,status:'pago' as const,recordedAt:new Date().toISOString()};
    movements.push(movement);linked.add(`movement:${movement.id}`);imported++;return {...line,matchedMovementId:movement.id};
  });
  return {data:{...data,movements,statementImports:(data.statementImports||[]).map(item=>item.id===batch.id?{...item,rows}:item),edited:true},imported,alreadyInTuudo};
}
