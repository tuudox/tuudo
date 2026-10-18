import { useEffect, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, FileUp, Search, Wallet } from 'lucide-react';
import { demoFinance, money, monthTotals, projectBalance, parseFinanceBackup, type FinanceData } from './finance-data';
import './finance.css';
import { CardsScreen } from './CardsScreen';
import { EntriesScreen } from './EntriesScreen';
import { AccountManagement } from './AccountManagement';
import {materializeRecurring,shiftMonth} from './card-actions';
import { BudgetScreen } from './BudgetScreen';
import { useAuth } from '../auth/auth-state';
import { supabase } from '../../lib/supabase';
import { ReportsScreen } from './ReportsScreen';
import { InvestmentsScreen } from './InvestmentsScreen';
import { ExchangeScreen } from './ExchangeScreen';

export function FinanceScreen() {
  const auth = useAuth();
  const [view, setView] = useState<'summary' | 'budget' | 'reports' | 'investments' | 'exchange' | 'cards' | 'entries' | 'manage'>('summary');
  const [data, setData] = useState<FinanceData>(demoFinance);
  const [month, setMonth] = useState('2026-10');
  const [currency, setCurrency] = useState('BRL');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('todos');
  const [account, setAccount] = useState('todas');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [financeSync, setFinanceSync] = useState<'idle' | 'loading' | 'saving' | 'saved' | 'error'>('idle');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const loadedSnapshot = useRef(false);
  const file = useRef<HTMLInputElement>(null);
  const ledger = useRef<HTMLElement>(null);
  const viewLabels: Record<typeof view, string> = { summary: 'Resumo e contas', budget: 'Orçamento', reports: 'Análises', investments: 'Patrimônio', exchange: 'Câmbio', cards: 'Faturas', entries: 'Lançamentos', manage: 'Cadastros' };
  useEffect(() => {
    const client = supabase;
    if (!auth.session?.user.id || !client) return;
    let active = true;
    setFinanceSync('loading');
    void Promise.resolve(client.from('finance_snapshots').select('state').eq('user_id', auth.session.user.id).maybeSingle())
      .then(({ data: row, error }) => {
        if (!active) return;
        if (error) { setFinanceSync('error'); return; }
        const snapshot = row?.state as Partial<FinanceData> | undefined;
        if (snapshot && Array.isArray(snapshot.accounts) && Array.isArray(snapshot.movements) && Array.isArray(snapshot.cards) && Array.isArray(snapshot.charges)) {
          setData({ ...snapshot, imported: true, balanceDate: typeof snapshot.balanceDate === 'string' ? snapshot.balanceDate : null } as FinanceData);
        }
        loadedSnapshot.current = true;
        setFinanceSync('saved');
      }).catch(() => active && setFinanceSync('error'));
    return () => { active = false; };
  }, [auth.session?.user.id]);
  useEffect(() => {
    const client = supabase;
    if (!auth.session?.user.id || !client || !loadedSnapshot.current || !data.imported) return;
    const timer = window.setTimeout(() => {
      setFinanceSync('saving');
      void Promise.resolve(client.from('finance_snapshots').upsert({ user_id: auth.session!.user.id, schema_version: 1, state: data as unknown as Record<string, unknown> }, { onConflict: 'user_id' }))
        .then(({ error }) => setFinanceSync(error ? 'error' : 'saved'))
        .catch(() => setFinanceSync('error'));
    }, 650);
    return () => window.clearTimeout(timer);
  }, [auth.session?.user.id, data]);
  const accounts = data.accounts.filter(a => a.currency === currency);
  const accountIds = new Set(accounts.filter(a => account === 'todas' || a.id === account).map(a => a.id));
  const monthly = data.movements.filter(m => m.date.startsWith(month) && accountIds.has(m.accountId));
  const totals = monthTotals(monthly);
  const projection = projectBalance(data, month, accountIds);
  const filtered = monthly.filter(m => (status === 'todos' || m.status === status) && `${m.title} ${m.category}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date(`${month}-15T12:00:00`));
  function changeMonth(next:string) {setData(current=>materializeRecurring(current,shiftMonth(next,11)));setMonth(next);}
  function shift(delta: number) {
    const date = new Date(`${month}-15T12:00:00`);
    date.setMonth(date.getMonth() + delta);
    changeMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  }
  async function openBackup(selected?: File) {
    if (!selected) return;
    setLoading(true); setError('');
    try {
      if (selected.size > 10 * 1024 * 1024) throw new Error('Escolha um backup de até 10 MB.');
      const parsed = parseFinanceBackup(await selected.text());
      setData(parsed); setAccount('todas'); setQuery(''); setStatus('todos');
      setCurrency(parsed.accounts.some(a => a.currency === 'BRL') ? 'BRL' : parsed.accounts[0]?.currency || 'BRL');
    } catch (e) {
      setError(e instanceof SyntaxError ? 'Não foi possível ler o JSON. Escolha um backup válido.' : e instanceof Error ? e.message : 'Não foi possível abrir o backup.');
    } finally { setLoading(false); if (file.current) file.current.value = ''; }
  }
  return <div className="finance-screen" aria-busy={loading}>
    <section className="finance-source" aria-label="Origem dos dados">
      <div><span className="eyebrow">{data.imported ? auth.session ? 'BACKUP TUUDO · TESTES DA SUA CONTA' : 'BACKUP LOCAL · TESTES NA SESSÃO' : 'PRÉVIA · DADOS FICTÍCIOS'}</span><p>{data.imported ? `${data.accounts.length} contas e ${data.movements.length} movimentações ${auth.session ? 'salvas na sua conta TUUDO.' : 'abertas nesta sessão.'}` : 'Explore a tela ou abra seu backup para conferir suas movimentações.'}</p><details><summary>Privacidade e uso do arquivo</summary><p>O arquivo é validado antes de entrar no app. {auth.session && data.imported ? 'Como você está conectado, os dados financeiros tratados ficam no banco exclusivo da sua conta TUUDO.' : 'Sem login, ele fica apenas na memória desta tela e não é enviado.'} O arquivo original não é modificado.</p></details></div>
      <input ref={file} id="finance-backup" className="finance-file" type="file" accept=".json,application/json" aria-label="Selecionar backup financeiro" onChange={e => void openBackup(e.target.files?.[0])} />
      <div className="finance-source-actions"><button className="capture" disabled={loading} onClick={() => file.current?.click()}><FileUp size={17}/>{loading ? 'Abrindo…' : data.imported ? 'Trocar backup' : 'Abrir backup'}</button>{data.imported && <button className="finance-link" onClick={() => {setData(demoFinance); setCurrency('BRL'); setAccount('todas'); setError('');}}>Fechar dados pessoais</button>}{auth.session && data.imported && <small className={`finance-sync finance-sync-${financeSync}`} role="status">{financeSync === 'saving' ? 'Salvando…' : financeSync === 'error' ? 'Não foi possível salvar' : 'Salvo na conta'}</small>}</div>
    </section>
    {data.edited && <p role="status" className="entry-notice">Alterações de teste nesta sessão. Trocar o arquivo, sair ou recarregar descarta esses ajustes.</p>}
    {error && <p role="alert" className="form-error">{error} O conjunto anterior foi mantido.</p>}
    <nav className="finance-views" aria-label="Visões financeiras"><button aria-pressed={view === 'summary'} onClick={() => setView('summary')}>Resumo e contas</button><button aria-pressed={view === 'budget'} onClick={() => setView('budget')}>Orçamento</button><button aria-pressed={view === 'reports'} onClick={() => setView('reports')}>Análises</button><button aria-pressed={view === 'investments'} onClick={() => setView('investments')}>Patrimônio</button><button aria-pressed={view === 'exchange'} onClick={() => setView('exchange')}>Câmbio</button><button aria-pressed={view === 'cards'} onClick={() => setView('cards')}>Faturas</button><button aria-pressed={view === 'entries'} onClick={() => setView('entries')}>Lançamentos</button><button aria-pressed={view === 'manage'} onClick={() => setView('manage')}>Cadastros</button></nav><nav className="finance-mobile-bottom" aria-label="Navegação financeira no celular"><button className={view === 'summary' ? 'active' : ''} onClick={() => setView('summary')}>Resumo</button><button className={view === 'entries' ? 'active' : ''} onClick={() => setView('entries')}>Lançamentos</button><button className={view === 'cards' ? 'active' : ''} onClick={() => setView('cards')}>Faturas</button><button className={mobileMoreOpen ? 'active' : ''} onClick={() => setMobileMoreOpen(value => !value)}>Mais <span aria-hidden="true">{mobileMoreOpen ? '⌃' : '⌄'}</span></button></nav>{mobileMoreOpen && <div className="finance-mobile-sheet"><div className="finance-mobile-sheet-head"><b>Mais em Finanças</b><button onClick={() => setMobileMoreOpen(false)} aria-label="Fechar menu">Fechar</button></div>{(['budget','reports','investments','exchange','manage'] as Array<typeof view>).map(key => <button key={key} className={view === key ? 'active' : ''} onClick={() => { setView(key); setMobileMoreOpen(false); }}>{viewLabels[key]}</button>)}</div>}
    {view === 'manage' ? <AccountManagement data={data} onChange={setData}/> : view === 'budget' ? <BudgetScreen data={data} month={month} currency={currency} userId={auth.session?.user.id}/> : view === 'reports' ? <ReportsScreen data={data} month={month} currency={currency}/> : view === 'investments' ? <InvestmentsScreen data={data}/> : view === 'exchange' ? <ExchangeScreen data={data}/> : view === 'entries' ? <EntriesScreen data={data} month={month} onMonthChange={changeMonth} onChange={setData} onOpenCards={()=>setView('cards')}/> : view === 'cards' ? <CardsScreen key={data.cards.map(c => c.id).join(',')} data={data} month={month} onMonthChange={changeMonth} onChange={setData}/> : <>
    <div className="finance-period"><div><span className="eyebrow">SEU MÊS EM PERSPECTIVA</span><div className="finance-month"><button aria-label="Mês anterior" onClick={() => shift(-1)}><ChevronLeft size={20}/></button><h2 aria-live="polite">{monthName}</h2><button aria-label="Próximo mês" onClick={() => shift(1)}><ChevronRight size={20}/></button></div></div><div className="finance-global-filters"><label>Conta<select aria-label="Conta" value={account} onChange={e => setAccount(e.target.value)}><option value="todas">Todas as contas</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Moeda<select aria-label="Moeda" value={currency} onChange={e => {setCurrency(e.target.value);setAccount('todas');}}>{[...new Set(data.accounts.map(a => a.currency))].map(c => <option key={c}>{c}</option>)}</select></label></div></div>
    <section className="finance-projection" aria-label="Projeção do saldo">
      <div><h2>Saldo projetado no fim do mês</h2><p className="projection-context">{account === 'todas' ? 'Todas as contas' : accounts.find(a => a.id === account)?.name} · {currency}</p>{projection ? <strong>{money(projection.projected, currency)}</strong> : <h3>Projeção indisponível para este período</h3>}<p>{projection ? `Base: saldos de ${data.balanceDate?.split('-').reverse().join('/')}. Inclui pendências atrasadas e as previstas até o fim do mês selecionado.` : 'Escolha o mês do backup ou um mês posterior. A projeção precisa da data de geração do arquivo.'}</p></div>
      {projection && <details className="projection-calculation"><summary>Como chegamos a esse saldo</summary><dl><div><dt>Saldo das contas selecionadas</dt><dd>{money(projection.balance, currency)}</dd></div><div><dt>+ A receber até o fim do mês</dt><dd>{money(projection.receivable, currency)}</dd></div><div><dt>− A pagar até o fim do mês</dt><dd>{money(projection.payable, currency)}</dd></div><div><dt>− Faturas ainda sem lançamento de pagamento</dt><dd>{money(projection.cardPayable, currency)}</dd></div>{(projection.transferIn > 0 || projection.transferOut > 0) && <><div><dt>+ Transferências a receber</dt><dd>{money(projection.transferIn, currency)}</dd></div><div><dt>− Transferências a enviar</dt><dd>{money(projection.transferOut, currency)}</dd></div></>}</dl></details>}
      {projection && <p role="status">{projection.unassignedInvoices > 0 ? `${projection.unassignedInvoices} fatura(s) em aberto sem conta definida: projeção incompleta. Defina a conta em Faturas.` : "Faturas com conta definida consideradas, sem repetir pagamentos vinculados."}</p>}<small>Inclui faturas com conta definida até o mês selecionado, descontados os pagamentos vinculados. Créditos excedentes não aumentam o saldo da conta. Câmbio e investimentos exigem revisão separada.</small>
    </section>
    <div className="finance-summary">
      <section className="finance-result"><span className="eyebrow">RESULTADO REALIZADO DO MÊS</span><strong>{money(totals.income - totals.expense, currency)}</strong><p>Recebido menos pago nas contas selecionadas.</p><div><span><ArrowDownLeft size={18}/> Recebido<b>{money(totals.income, currency)}</b></span><span><ArrowUpRight size={18}/> Pago<b>{money(totals.expense, currency)}</b></span></div></section>
      <section className="panel finance-pending"><span className="eyebrow">AINDA NESTE MÊS</span><h3>O que está previsto</h3><dl><div><dt>A pagar</dt><dd>{money(totals.payable, currency)}</dd></div><div><dt>A receber</dt><dd>{money(totals.receivable, currency)}</dd></div></dl><p>Valores pendentes, separados do realizado.</p></section>
    </div>
    <section className="finance-accounts" aria-label="Saldos das contas"><div className="finance-section-title"><h2>Onde seu dinheiro está</h2><span>{data.edited ? 'Saldos com ajustes de teste. Base no ' : 'Saldos informados no '}{data.imported ? 'backup' : 'exemplo'} · não seguem o filtro mensal</span></div><div className="finance-account-grid">{accounts.map(a => <article key={a.id}><button type="button" className="card-open-target" aria-label={'Ver movimentações de '+a.name} onClick={()=>{setAccount(a.id);setQuery('');setStatus('todos');ledger.current?.focus();ledger.current?.scrollIntoView({block:'start'});}}/><Wallet size={19}/><span>{a.name}</span><strong>{money(a.balance, a.currency)}</strong><small className="account-card-link">Ver movimentações →</small></article>)}{!accounts.length && <p>Nenhuma conta nesta moeda.</p>}</div></section>
    <section ref={ledger} tabIndex={-1} aria-labelledby="account-ledger-title" className="panel finance-ledger"><div className="finance-section-title"><h2 id="account-ledger-title">{account === 'todas' ? 'Movimentações' : 'Movimentações · '+accounts.find(a=>a.id===account)?.name}</h2>{account!=='todas'&&<button className="capture" onClick={()=>{setAccount('todas');setQuery('');setStatus('todos');}}>Ver todas as contas</button>}<span>{filtered.length} de {monthly.length} no mês</span></div><div className="finance-filters"><label className="finance-search"><Search size={17}/><input aria-label="Buscar movimentações" placeholder="Buscar descrição ou categoria" value={query} onChange={e => setQuery(e.target.value)}/></label><label>Situação<select aria-label="Situação" value={status} onChange={e => setStatus(e.target.value)}><option value="todos">Todas</option><option value="pago">Pago / recebido</option><option value="pendente">Pendente</option></select></label></div>
    <p className="finance-scope">Esta etapa mostra receitas e despesas das contas. Compras de cartão ficam em Faturas. Transferências, câmbio e investimentos não são somados nesta lista.</p>
    <div className="finance-list">{filtered.slice(0, 100).map(m => <article key={m.id} className="finance-movement"><span className={'finance-direction ' + m.type}>{m.type === 'receita' ? <ArrowDownLeft size={19}/> : <ArrowUpRight size={19}/>}</span><div className="finance-description"><h3>{m.title}</h3><p>{m.date.slice(8, 10)}/{m.date.slice(5, 7)} · {m.category} · {accounts.find(a => a.id === m.accountId)?.name}</p></div><div className="finance-value"><strong>{m.type === 'despesa' ? '−' : '+'} {money(m.cents, currency)}</strong><span className={m.status === 'pendente' ? 'pending' : ''}>{m.status === 'pendente' ? 'Pendente' : m.type === 'receita' ? 'Recebido' : 'Pago'}</span></div></article>)}</div>
    {!filtered.length && <p className="finance-empty">Nenhuma movimentação com esses filtros. Escolha outro mês, conta ou termo de busca.</p>}{filtered.length > 100 && <p>Mostrando as primeiras 100 movimentações. Refine a busca para encontrar as demais.</p>}
    </section>
    </>}
  </div>;
}
