import {useMemo,useRef,useState,type ChangeEvent,type FormEvent} from 'react';
import {AlertTriangle,CheckCircle2,ClipboardCheck,FileUp,Link2,Unlink2,UploadCloud} from 'lucide-react';
import {money,type FinanceData,type StatementImport,type StatementLine} from './finance-data';
import {importStatement,importUnmatchedStatementLines,isStatementBalanceLine,linkStatementLine,parseStatementBalance,parseStatementCsv,parseStatementPdfText,removeStatementImport,saveAccountReconciliation,statementCandidates,unlinkStatementLine,type StatementCandidate} from './reconciliation-actions';
import {maskAmount} from './entry-actions';
import {extractStatementPdfText} from './statement-pdf';

function todayLocal(){const date=new Date();return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
function displayDate(value:string){return value.split('-').reverse().join('/');}
function candidateForLine(data:FinanceData,accountId:string,line:StatementLine):StatementCandidate|undefined{
  if(line.matchedMovementId){const movement=data.movements.find(item=>item.id===line.matchedMovementId);if(movement)return {id:movement.id,kind:'movement',date:movement.date,description:movement.title,signedCents:movement.type==='receita'?movement.cents:-movement.cents};}
  if(line.matchedTransferId){const transfer=data.transfers.find(item=>item.id===line.matchedTransferId);if(transfer)return {id:transfer.id,kind:'transfer',date:transfer.date,description:transfer.title,signedCents:transfer.fromId===accountId?-transfer.cents:transfer.cents};}
  return undefined;
}

export function AccountReconciliation({data,onChange}:{data:FinanceData;onChange:(next:FinanceData)=>void}){
  const activeAccounts=data.accounts.filter(account=>!account.archived);
  const [accountId,setAccountId]=useState(activeAccounts[0]?.id||'');
  const account=activeAccounts.find(item=>item.id===accountId)||activeAccounts[0];
  const [date,setDate]=useState(todayLocal);
  const [statementBalance,setStatementBalance]=useState('');
  const [note,setNote]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [statementError,setStatementError]=useState('');
  const [statementNotice,setStatementNotice]=useState('');
  const [confirmAction,setConfirmAction]=useState<{kind:'remove'|'import';batch:StatementImport}|null>(null);
  const [statementProcessing,setStatementProcessing]=useState(false);
  const [selectedImportId,setSelectedImportId]=useState('');
  const [selectedCandidates,setSelectedCandidates]=useState<Record<string,string>>({});
  const [statementCategories,setStatementCategories]=useState<Record<string,string>>({});
  const fileRef=useRef<HTMLInputElement>(null);
  const statementCents=useMemo(()=>{try{return statementBalance?parseStatementBalance(statementBalance):null;}catch{return null;}},[statementBalance]);
  const difference=statementCents===null||!account?null:statementCents-account.balance;
  const records=(data.accountReconciliations||[]).filter(record=>record.accountId===account?.id).sort((a,b)=>b.date.localeCompare(a.date)||b.recordedAt.localeCompare(a.recordedAt));
  const batches=(data.statementImports||[]).filter(batch=>batch.accountId===account?.id).sort((a,b)=>b.importedAt.localeCompare(a.importedAt));
  const currentBatch=batches.find(batch=>batch.id===selectedImportId)||batches[0];
  const matchingTotals=(()=>{
    const linked=new Set<string>();for(const batch of data.statementImports||[])for(const line of batch.rows){if(line.matchedMovementId)linked.add(`movement:${line.matchedMovementId}`);if(line.matchedTransferId)linked.add(`transfer:${line.matchedTransferId}:${batch.accountId}`);}
    const appOnly:StatementCandidate[]=[];
    if(currentBatch&&account){
      for(const movement of data.movements.filter(item=>item.accountId===account.id&&item.status==='pago'&&item.date>=currentBatch.startDate&&item.date<=currentBatch.endDate))if(!linked.has(`movement:${movement.id}`))appOnly.push({id:movement.id,kind:'movement',date:movement.date,description:movement.title,signedCents:movement.type==='receita'?movement.cents:-movement.cents});
      for(const transfer of data.transfers.filter(item=>item.status==='pago'&&item.date>=currentBatch.startDate&&item.date<=currentBatch.endDate)){if(transfer.fromId===account.id&&!linked.has(`transfer:${transfer.id}:${account.id}`))appOnly.push({id:transfer.id,kind:'transfer',date:transfer.date,description:transfer.title,signedCents:-transfer.cents});if(transfer.toId===account.id&&!linked.has(`transfer:${transfer.id}:${account.id}`))appOnly.push({id:transfer.id,kind:'transfer',date:transfer.date,description:transfer.title,signedCents:transfer.cents});}
    }
    const transactionRows=currentBatch?.rows.filter(row=>!isStatementBalanceLine(row.description))||[];
    return {appOnly:appOnly.sort((a,b)=>b.date.localeCompare(a.date)),linked:transactionRows.filter(row=>row.matchedMovementId||row.matchedTransferId).length,unlinked:transactionRows.filter(row=>!row.matchedMovementId&&!row.matchedTransferId).length,rows:transactionRows.length,divergent:transactionRows.filter(row=>{const target=candidateForLine(data,currentBatch!.accountId,row);return !!target&&target.signedCents!==row.signedCents;}).length};
  })();

  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setError('');setNotice('');
    try{
      if(!account)throw new Error('Cadastre uma conta antes de iniciar a conciliação.');
      const amount=parseStatementBalance(statementBalance);
      onChange(saveAccountReconciliation(data,{id:crypto.randomUUID(),accountId:account.id,date,statementBalanceCents:amount,note}));
      setStatementBalance('');setNote('');setNotice('Conferência registrada. O saldo da conta não foi alterado.');
    }catch(err){setError(err instanceof Error?err.message:'Confira os dados e tente novamente.');}
  }
  async function uploadStatement(event:ChangeEvent<HTMLInputElement>){
    const file=event.target.files?.[0];if(!file||!account)return;
    setStatementError('');setStatementNotice('');setStatementProcessing(true);
    try{
      const isPdf=file.type==='application/pdf'||file.name.toLocaleLowerCase('pt-BR').endsWith('.pdf');
      const raw=isPdf?await extractStatementPdfText(file):await file.text();
      const lines=isPdf?parseStatementPdfText(raw):parseStatementCsv(raw);const batchId=crypto.randomUUID();
      const next=importStatement(data,{accountId:account.id,sourceName:file.name,raw,lines,id:batchId,rowIds:lines.map(()=>crypto.randomUUID())});
      onChange(next);setSelectedImportId(batchId);setSelectedCandidates({});setStatementNotice(`Extrato importado: ${lines.length} linhas, ${next.statementImports?.find(batch=>batch.id===batchId)?.rows.filter(row=>row.matchedMovementId||row.matchedTransferId).length||0} vínculos automáticos.`);
    }catch(reason){setStatementError(reason instanceof Error?reason.message:'Não foi possível ler o extrato.');}
    finally{setStatementProcessing(false);if(fileRef.current)fileRef.current.value='';}
  }
  function linkLine(batch:StatementImport,line:StatementLine){
    const key=selectedCandidates[line.id];const candidate=statementCandidates(data,batch.accountId,line,line.id).find(item=>`${item.kind}:${item.id}`===key);
    if(!candidate){setStatementError('Escolha um lançamento do TUUDO para vincular.');return;}
    try{onChange(linkStatementLine(data,batch.id,line.id,candidate));setStatementError('');setStatementNotice('Lançamento vinculado. A conciliação não altera os saldos.');setSelectedCandidates(current=>({...current,[line.id]:''}));}catch(reason){setStatementError(reason instanceof Error?reason.message:'Não foi possível vincular o lançamento.');}
  }
  function removeBatch(batch:StatementImport){
    setConfirmAction({kind:'remove',batch});
  }
  function importMissing(batch:StatementImport){
    setConfirmAction({kind:'import',batch});
  }
  function confirmStatementAction(){
    if(!confirmAction)return;
    if(confirmAction.kind==='remove'){
      onChange(removeStatementImport(data,confirmAction.batch.id));setSelectedImportId('');setStatementNotice('Extrato e vínculos removidos. Os lançamentos financeiros foram preservados.');setConfirmAction(null);return;
    }
    try{const result=importUnmatchedStatementLines(data,confirmAction.batch.id,statementCategories);onChange(result.data);setStatementNotice(`${result.imported} ${result.imported===1?'lançamento importado':'lançamentos importados'} e ${result.alreadyInTuudo} ${result.alreadyInTuudo===1?'já existente vinculado':'já existentes vinculados'}. Saldos preservados.`);setStatementError('');setConfirmAction(null);}
    catch(reason){setStatementError(reason instanceof Error?reason.message:'Não foi possível importar os itens.');setConfirmAction(null);}
  }
  function categorySuggestion(line:StatementLine){
    const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
    const found=[...data.movements.filter(item=>item.accountId===account?.id).map(item=>({title:item.title,category:item.category})),...data.charges.map(item=>({title:item.title,category:item.category}))].find(item=>normalize(item.title)===normalize(line.description));
    return found?.category||'Sem categoria';
  }
  return <section className="account-reconciliation" aria-labelledby="reconciliation-title">
    <header className="reconciliation-hero"><div><span className="eyebrow">SALDOS E EXTRATOS</span><h2 id="reconciliation-title">Conciliação de contas</h2><p>Compare os itens do extrato com seus lançamentos, encontre diferenças e confira o saldo final da conta.</p></div><ClipboardCheck size={34} aria-hidden="true"/></header>
    {!activeAccounts.length?<p className="panel reconciliation-empty">Cadastre uma conta em Cadastros para começar a conferir saldos.</p>:<>
      <section className="panel statement-match-panel" aria-labelledby="statement-match-title">
        <div className="finance-section-title"><div><h3 id="statement-match-title">Conciliar lançamentos do extrato</h3><p>Importe um extrato em CSV ou PDF. O TUUDO sugere vínculos por valor e data para você revisar.</p></div><button type="button" className="secondary statement-upload-trigger" disabled={statementProcessing} onClick={()=>fileRef.current?.click()}><UploadCloud size={17}/>{statementProcessing?'Lendo extrato…':'Importar extrato'}</button></div>
        <input ref={fileRef} className="statement-file-input" type="file" accept=".csv,text/csv,.pdf,application/pdf" aria-label="Selecionar extrato CSV ou PDF" onChange={event=>void uploadStatement(event)}/>
        <label className="statement-account-label">Conta do extrato<select aria-label="Conta da conciliação" value={account?.id||''} onChange={event=>{setAccountId(event.target.value);setSelectedImportId('');setStatementError('');setStatementNotice('');}}>{activeAccounts.map(item=><option key={item.id} value={item.id}>{item.name} · {item.currency}</option>)}</select></label>
        <p className="statement-import-hint"><FileUp size={15}/> <span><b>CSV:</b> Data, Descrição e Valor ou colunas Débito e Crédito. <b>PDF:</b> extrato digital com texto selecionável, até 10 MB e 100 páginas; PDF escaneado não é lido. Revise as linhas antes de importar itens. O arquivo original não é enviado a terceiros.</span></p>
        {batches.length>0&&<>
          <div className="statement-batch-controls"><label>Extrato importado<select aria-label="Extrato importado" value={currentBatch?.id||''} onChange={event=>setSelectedImportId(event.target.value)}>{batches.map(batch=><option key={batch.id} value={batch.id}>{batch.sourceName} · {displayDate(batch.startDate)} a {displayDate(batch.endDate)}</option>)}</select></label>{currentBatch&&<button type="button" className="statement-remove" onClick={()=>removeBatch(currentBatch)}>Excluir extrato</button>}</div>
          {currentBatch&&<>
            <div className="statement-summary" aria-label="Resumo da conciliação"><article><span>Linhas no extrato</span><strong>{matchingTotals.rows}</strong></article><article><span>Vinculadas</span><strong>{matchingTotals.linked}</strong></article><article className={matchingTotals.unlinked?'statement-summary-alert':''}><span>Sem lançamento no TUUDO</span><strong>{matchingTotals.unlinked}</strong></article><article className={matchingTotals.appOnly.length?'statement-summary-alert':''}><span>Só no TUUDO</span><strong>{matchingTotals.appOnly.length}</strong></article></div>
            {matchingTotals.unlinked>0&&<div className="statement-bulk-import"><p>Revise as categorias dos itens sem correspondência e importe o extrato em lote. Lançamentos já reconhecidos no TUUDO serão apenas vinculados.</p><button type="button" className="primary" onClick={()=>importMissing(currentBatch)}>Revisar e importar {matchingTotals.unlinked} {matchingTotals.unlinked===1?'item':'itens'}</button></div>}
            {matchingTotals.divergent>0&&<p className="statement-variance" role="status"><AlertTriangle size={17}/>{matchingTotals.divergent} {matchingTotals.divergent===1?'vínculo com valor diferente':'vínculos com valor diferente'}. Confira a diferença antes de encerrar a conciliação.</p>}
            <div className="statement-line-list" aria-label="Itens do extrato">
              {currentBatch.rows.filter(line=>!isStatementBalanceLine(line.description)).map(line=>{
                const matched=candidateForLine(data,currentBatch.accountId,line);const candidates=statementCandidates(data,currentBatch.accountId,line,line.id);const selected=selectedCandidates[line.id]||candidates[0]&&`${candidates[0].kind}:${candidates[0].id}`||'';const delta=matched?line.signedCents-matched.signedCents:0;
                return <article className={'statement-line'+(matched?' is-linked':'')} key={line.id}>
                  <div className="statement-line-main"><span className={matched&&delta===0?'reconciliation-status-good':'reconciliation-status-open'}>{matched&&delta===0?<CheckCircle2 size={18}/>:<AlertTriangle size={18}/>}</span><div><h4>{line.description}</h4><p>{displayDate(line.date)} · Extrato</p></div><strong>{money(line.signedCents,account?.currency)}</strong></div>
                  {!matched&&<label className="statement-import-category">Categoria sugerida — revise antes de importar<select aria-label={`Categoria de ${line.description}`} value={statementCategories[line.id]??categorySuggestion(line)} onChange={event=>setStatementCategories(current=>({...current,[line.id]:event.target.value}))}>{[...new Set(['Sem categoria','Alimentação','Transporte','Saúde','Casa','Lazer','Trabalho','Outros',...data.movements.map(item=>item.category),...data.charges.map(item=>item.category)])].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(category=><option key={category} value={category}>{category}</option>)}</select></label>}
                  {matched?<div className="statement-match-detail"><p><Link2 size={15}/><span>TUUDO: {matched.description} · {displayDate(matched.date)} · {money(matched.signedCents,account?.currency)}</span></p>{delta!==0&&<small>Diferença de valor: {money(delta,account?.currency)}</small>}<button type="button" className="statement-unlink" aria-label={`Desvincular ${line.description}`} onClick={()=>{onChange(unlinkStatementLine(data,currentBatch.id,line.id));setStatementNotice('Vínculo removido.');}}><Unlink2 size={15}/>Desvincular</button></div>:<div className="statement-link-controls">{candidates.length>0?<><label>Possível lançamento do TUUDO<select aria-label={`Possível lançamento para ${line.description}`} value={selected} onChange={event=>setSelectedCandidates(current=>({...current,[line.id]:event.target.value}))}>{candidates.map(candidate=><option key={`${candidate.kind}:${candidate.id}`} value={`${candidate.kind}:${candidate.id}`}>{candidate.description} · {displayDate(candidate.date)} · {money(candidate.signedCents,account?.currency)}{candidate.signedCents===line.signedCents?' · valor igual':''}</option>)}</select></label><button type="button" className="secondary" onClick={()=>linkLine(currentBatch,line)}>Vincular</button></>:<span>Sem lançamento correspondente no TUUDO</span>}</div>}
                </article>;
              })}
            </div>
            <section className="statement-app-only" aria-labelledby="statement-app-only-title"><div className="finance-section-title"><div><h4 id="statement-app-only-title">Lançamentos do TUUDO sem par no extrato</h4><p>Itens pagos da conta entre {displayDate(currentBatch.startDate)} e {displayDate(currentBatch.endDate)}.</p></div></div>{matchingTotals.appOnly.length?<ul>{matchingTotals.appOnly.map(item=><li key={`${item.kind}:${item.id}`}><span>{item.description}<small>{displayDate(item.date)} · {item.kind==='transfer'?'Transferência':'Lançamento'}</small></span><strong>{money(item.signedCents,account?.currency)}</strong></li>)}</ul>:<p className="reconciliation-empty">Nenhum lançamento pago sem correspondência nesse período.</p>}</section>
          </>}
        </>}
        {!batches.length&&<div className="statement-empty"><FileUp size={22}/><p>Nenhum extrato importado para esta conta.</p><small>Os lançamentos serão comparados sem alterar saldo ou criar registros automaticamente. Aceita CSV e PDF digital.</small><button type="button" className="secondary" disabled={statementProcessing} onClick={()=>fileRef.current?.click()}>{statementProcessing?'Lendo extrato…':'Escolher CSV ou PDF'}</button></div>}
        {statementError&&<p role="alert" className="form-error">{statementError}</p>}{statementNotice&&<p role="status" className="entry-feedback">{statementNotice}</p>}
      </section>
      <section className="panel reconciliation-form-panel" aria-label="Nova conferência de saldo">
        <div className="finance-section-title"><div><h3>Conferir saldo final</h3><p>Compare o saldo registrado no TUUDO com o saldo do banco na mesma data.</p></div></div>
        <form className="reconciliation-form" onSubmit={submit}>
          <label>Data do saldo no extrato<input aria-label="Data do saldo no extrato" type="date" required value={date} onChange={event=>setDate(event.target.value)}/></label>
          <div className="reconciliation-balances">
            <div><span>Saldo registrado no TUUDO</span><strong>{account?money(account.balance,account.currency):'—'}</strong><small>Conta selecionada · saldo atual</small></div>
            <label>Saldo do extrato<input aria-label="Saldo do extrato" inputMode="numeric" autoComplete="off" placeholder="0,00" value={statementBalance} onChange={event=>{try{setStatementBalance(maskAmount(event.target.value));setError('');}catch{setError('O saldo ultrapassa o limite suportado.');}}}/><small>{account?.currency||''} · use o valor da mesma data</small></label>
            <div className={difference===0?'reconciliation-match':difference===null?'':'reconciliation-gap'}><span>Diferença</span><strong>{difference===null?'—':money(difference,account?.currency)}</strong><small>{difference===null?'Informe o saldo do extrato':difference===0?'Saldos iguais':difference>0?'Extrato acima do TUUDO':'Extrato abaixo do TUUDO'}</small></div>
          </div>
          <label className="reconciliation-note">Observação (opcional)<input maxLength={240} value={note} onChange={event=>setNote(event.target.value)} placeholder="Ex.: extrato fechado em 18/10"/></label>
          <p className="reconciliation-guidance">Registrar a conferência não altera o saldo nem cria lançamentos. O TUUDO usa o saldo atual e não reconstrói saldos históricos.</p>
          {error&&<p role="alert" className="form-error">{error}</p>}{notice&&<p role="status" className="entry-feedback">{notice}</p>}
          <button className="primary" type="submit">Registrar conferência</button>
        </form>
      </section>
      <section className="panel reconciliation-history" aria-labelledby="reconciliation-history-title"><div className="finance-section-title"><div><h3 id="reconciliation-history-title">Histórico de conferências de saldo</h3><p>{account?.name} · {records.length} {records.length===1?'registro':'registros'}</p></div></div>
        {records.length?<div className="reconciliation-record-list">{records.map(record=>{const delta=record.statementBalanceCents-record.appBalanceCents;return <article key={record.id} className="reconciliation-record"><span className={delta===0?'reconciliation-status-good':'reconciliation-status-open'}>{delta===0?<CheckCircle2 size={19}/>:<AlertTriangle size={19}/>}</span><div><h4>{displayDate(record.date)}</h4><p>TUUDO {money(record.appBalanceCents,account?.currency)} · Extrato {money(record.statementBalanceCents,account?.currency)}</p>{record.note&&<small>{record.note}</small>}</div><strong className={delta===0?'reconciliation-delta-good':'reconciliation-delta-open'}>{delta===0?'Saldos iguais':money(delta,account?.currency)}</strong></article>;})}</div>:<p className="reconciliation-empty">Ainda não há conferências salvas para esta conta.</p>}
      </section>
    </>}
    {confirmAction&&<dialog open className="statement-dialog-backdrop" aria-labelledby="statement-confirm-title"><section className="panel"><h3 id="statement-confirm-title">{confirmAction.kind==='remove'?'Excluir extrato?':'Importar lançamentos?'}</h3><p>{confirmAction.kind==='remove'?`O extrato “${confirmAction.batch.sourceName}” e seus vínculos serão removidos. Os lançamentos do TUUDO serão preservados.`:`Os itens sem correspondência serão importados como lançamentos pagos. Os saldos atuais das contas não serão alterados; o arquivo ficará registrado como histórico.`}</p><div className="entry-actions"><button type="button" className="primary" onClick={confirmStatementAction}>{confirmAction.kind==='remove'?'Excluir extrato':'Importar lançamentos'}</button><button type="button" className="capture" onClick={()=>setConfirmAction(null)}>Cancelar</button></div></section></dialog>}
  </section>;
}
