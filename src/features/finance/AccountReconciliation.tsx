import {useMemo,useState,type FormEvent} from 'react';
import {AlertTriangle,CheckCircle2,ClipboardCheck} from 'lucide-react';
import {money,type FinanceData} from './finance-data';
import {parseStatementBalance,saveAccountReconciliation} from './reconciliation-actions';
import {maskAmount} from './entry-actions';

function todayLocal(){const date=new Date();return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}

export function AccountReconciliation({data,onChange}:{data:FinanceData;onChange:(next:FinanceData)=>void}){
  const activeAccounts=data.accounts.filter(account=>!account.archived);
  const [accountId,setAccountId]=useState(activeAccounts[0]?.id||'');
  const account=activeAccounts.find(item=>item.id===accountId)||activeAccounts[0];
  const [date,setDate]=useState(todayLocal);
  const [statementBalance,setStatementBalance]=useState('');
  const [note,setNote]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const statementCents=useMemo(()=>{try{return statementBalance?parseStatementBalance(statementBalance):null;}catch{return null;}},[statementBalance]);
  const difference=statementCents===null||!account?null:statementCents-account.balance;
  const records=(data.accountReconciliations||[]).filter(record=>record.accountId===account?.id).sort((a,b)=>b.date.localeCompare(a.date)||b.recordedAt.localeCompare(a.recordedAt));
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setError('');setNotice('');
    try{
      if(!account)throw new Error('Cadastre uma conta antes de iniciar a conciliação.');
      const amount=parseStatementBalance(statementBalance);
      onChange(saveAccountReconciliation(data,{id:crypto.randomUUID(),accountId:account.id,date,statementBalanceCents:amount,note}));
      setStatementBalance('');setNote('');setNotice('Conferência registrada. O saldo da conta não foi alterado.');
    }catch(err){setError(err instanceof Error?err.message:'Confira os dados e tente novamente.');}
  }
  return <section className="account-reconciliation" aria-labelledby="reconciliation-title">
    <header className="reconciliation-hero"><div><span className="eyebrow">SALDOS E EXTRATOS</span><h2 id="reconciliation-title">Conciliação de contas</h2><p>Compare o saldo registrado no TUUDO com o saldo do extrato e guarde cada conferência para acompanhar diferenças.</p></div><ClipboardCheck size={34} aria-hidden="true"/></header>
    {!activeAccounts.length?<p className="panel reconciliation-empty">Cadastre uma conta em Cadastros para começar a conferir saldos.</p>:<>
      <section className="panel reconciliation-form-panel" aria-label="Nova conferência de saldo">
        <div className="finance-section-title"><div><h3>Conferir um saldo</h3><p>Escolha uma conta e informe o saldo exibido pelo banco.</p></div></div>
        <form className="reconciliation-form" onSubmit={submit}>
          <label>Conta<select aria-label="Conta da conciliação" value={account?.id||''} onChange={event=>setAccountId(event.target.value)}>{activeAccounts.map(item=><option key={item.id} value={item.id}>{item.name} · {item.currency}</option>)}</select></label>
          <label>Data do saldo no extrato<input aria-label="Data do saldo no extrato" type="date" required value={date} onChange={event=>setDate(event.target.value)}/></label>
          <div className="reconciliation-balances">
            <div><span>Saldo registrado no TUUDO</span><strong>{account?money(account.balance,account.currency):'—'}</strong><small>Conta selecionada · saldo atual</small></div>
            <label>Saldo do extrato<input aria-label="Saldo do extrato" inputMode="numeric" autoComplete="off" placeholder="0,00" value={statementBalance} onChange={event=>{try{setStatementBalance(maskAmount(event.target.value));}catch{setError('O saldo ultrapassa o limite suportado.');}}}/><small>{account?.currency||''} · use o valor da mesma data</small></label>
            <div className={difference===0?'reconciliation-match':difference===null?'':'reconciliation-gap'}><span>Diferença</span><strong>{difference===null?'—':money(difference,account?.currency)}</strong><small>{difference===null?'Informe o saldo do extrato':difference===0?'Saldos iguais':difference>0?'Extrato acima do TUUDO':'Extrato abaixo do TUUDO'}</small></div>
          </div>
          <label className="reconciliation-note">Observação (opcional)<input maxLength={240} value={note} onChange={event=>setNote(event.target.value)} placeholder="Ex.: extrato fechado em 18/10"/></label>
          <p className="reconciliation-guidance">Confira valores referentes à mesma data. O saldo do TUUDO exibido é o atual; o app não reconstrói saldos históricos. Registrar a conferência não altera o saldo nem cria lançamentos.</p>
          {error&&<p role="alert" className="form-error">{error}</p>}{notice&&<p role="status" className="entry-feedback">{notice}</p>}
          <button className="primary" type="submit">Registrar conferência</button>
        </form>
      </section>
      <section className="panel reconciliation-history" aria-labelledby="reconciliation-history-title"><div className="finance-section-title"><div><h3 id="reconciliation-history-title">Histórico de conferências</h3><p>{account?.name} · {records.length} {records.length===1?'registro':'registros'}</p></div></div>
        {records.length?<div className="reconciliation-record-list">{records.map(record=>{const delta=record.statementBalanceCents-record.appBalanceCents;return <article key={record.id} className="reconciliation-record"><span className={delta===0?'reconciliation-status-good':'reconciliation-status-open'}>{delta===0?<CheckCircle2 size={19}/>:<AlertTriangle size={19}/>}</span><div><h4>{record.date.split('-').reverse().join('/')}</h4><p>TUUDO {money(record.appBalanceCents,account?.currency)} · Extrato {money(record.statementBalanceCents,account?.currency)}</p>{record.note&&<small>{record.note}</small>}</div><strong className={delta===0?'reconciliation-delta-good':'reconciliation-delta-open'}>{delta===0?'Conciliado':money(delta,account?.currency)}</strong></article>;})}</div>:<p className="reconciliation-empty">Ainda não há conferências salvas para esta conta.</p>}
      </section>
    </>}
  </section>;
}
