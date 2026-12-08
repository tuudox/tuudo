import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, ChevronDown, Search, Wallet, Plus, Headphones } from 'lucide-react';
import { emptyFinance, monthTotals, projectBalance, type FinanceData } from './finance-data';
import {isReimbursableExpense,isReimbursementIncome} from './reimbursements';
import './finance.css';
import { InstallmentsScreen } from './InstallmentsScreen';
import { CardsScreen } from './CardsScreen';
import { EntriesScreen, EntryForm } from './EntriesScreen';
import { AccountManagement } from './AccountManagement';
import {materializeRecurring,shiftMonth} from './card-actions';
import {materializeExpenseRecurring} from './entry-actions';
import { BudgetScreen } from './BudgetScreen';
import { useAuth } from '../auth/auth-state';
import { supabase } from '../../lib/supabase';
import { ReportsScreen } from './ReportsScreen';
import { InvestmentsScreen } from './InvestmentsScreen';
import { ExchangeScreen } from './ExchangeScreen';
import { AccountReconciliation } from './AccountReconciliation';
import { createRecurringExpense, saveCardPurchase, saveEntry } from './entry-actions';
import { DueAlerts } from './DueAlerts';
import { CashFlowWindow } from './CashFlowWindow';
import { ProjectedBalanceChart } from './ProjectedBalanceChart';
import { buildDueAlerts, type DueAlert } from './due-alerts';
import { defaultDueAlertPreferences, normalizeDueAlertPreferences, readDueAlertPreferences, saveDueAlertPreferences } from './due-alert-preferences';
import { flushFinancePendingWrites, pendingFinanceWrites, queueFinanceUpsert } from './finance-pending-writes';
import { currentSaoPauloMonth } from './reports-data';
import { FinancialGoalsScreen } from './FinancialGoalsScreen';
import { FinanceMonthPicker } from './FinanceMonthPicker';
import { MoneyValue } from './MoneyValue';

type FinanceView = 'summary' | 'budget' | 'goals' | 'reports' | 'investments' | 'exchange' | 'cards' | 'installments' | 'entries' | 'review' | 'manage' | 'reconciliation';
const financeWrites = new Map<string, Promise<void>>();
const pendingFinanceKey = (userId: string) => `tuudo.finance.pending.v1.${userId}`;

function readPendingFinance(userId: string) {
  try { return localStorage.getItem(pendingFinanceKey(userId)); }
  catch { return null; }
}
function parsePendingFinance(raw:string,validate:(value:unknown)=>FinanceData):{state:FinanceData;baseUpdatedAt:string|null}{
  const value=JSON.parse(raw);
  if(value&&typeof value==='object'&&!Array.isArray(value)&&value.tuudoPending===1)
    return {state:validate(value.state),baseUpdatedAt:typeof value.baseUpdatedAt==='string'?value.baseUpdatedAt:null};
  return {state:validate(value),baseUpdatedAt:null};
}

function queueFinanceWrite(userId: string, write: () => Promise<void>) {
  const task = (financeWrites.get(userId) ?? Promise.resolve()).catch(() => {}).then(write);
  financeWrites.set(userId, task);
  const release = () => { if (financeWrites.get(userId) === task) financeWrites.delete(userId); };
  void task.then(release, release);
  return task;
}
function viewFromParameter(value: string | null): FinanceView {
  if (value === 'quick') return 'entries';
  if (value === 'summary' || value === 'budget' || value === 'goals' || value === 'reports' || value === 'investments' || value === 'exchange' || value === 'cards' || value === 'installments' || value === 'entries' || value === 'review' || value === 'manage' || value === 'reconciliation') return value;
  return 'summary';
}

export function FinanceScreen() {
  const [clockNow,setClockNow]=useState(()=>Date.now());
  useEffect(()=>{const timer=window.setInterval(()=>setClockNow(Date.now()),60_000);return()=>window.clearInterval(timer);},[]);
  const auth = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialView = searchParams.get('view');
  const [viewState, setViewState] = useState({ parameter: initialView, value: viewFromParameter(initialView) });
  const view = viewState.parameter === initialView ? viewState.value : viewFromParameter(initialView);
  const setView = useCallback((value: FinanceView) => setViewState({ parameter: searchParams.get('view'), value }), [searchParams, setViewState]);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);
  const [entryOpen, setEntryOpen] = useState(initialView === 'quick');
  useEffect(() => {
    const openQuickEntry = () => { setView('entries'); setEntryOpen(true); };
    window.addEventListener('tuudo:open-quick-entry', openQuickEntry);
    return () => window.removeEventListener('tuudo:open-quick-entry', openQuickEntry);
  }, [setView]);
  const userId = auth.session?.user.id;
  const [dataRecord,setDataRecord]=useState<{userId?:string;value:FinanceData}>({userId,value:emptyFinance});
  const data=dataRecord.userId===userId?dataRecord.value:emptyFinance;
  const setData=useCallback((update:FinanceData|((current:FinanceData)=>FinanceData))=>setDataRecord(current=>({userId,value:typeof update==='function'?update(current.userId===userId?current.value:emptyFinance):update})),[userId]);
  const [savedDuePreferences, setSavedDuePreferences] = useState(() => ({ userId, preferences: readDueAlertPreferences(userId) }));
  const [duePreferencesHydratedFor, setDuePreferencesHydratedFor] = useState<string | null>(null);
  const [duePreferencesSyncMessage, setDuePreferencesSyncMessage] = useState('');
  const loadedDuePreferences = useRef<typeof defaultDueAlertPreferences | null>(null);
  const dueAlertPreferences = savedDuePreferences.userId === userId ? savedDuePreferences.preferences : readDueAlertPreferences(userId);
  useEffect(() => {
    const client = supabase;
    if (!userId || !client) return;
    let active = true;
    loadedDuePreferences.current = null;
    const localPreferences = readDueAlertPreferences(userId);
    void Promise.resolve(client.from('finance_notification_preferences').select('days_ahead, excluded_account_ids, excluded_card_ids').eq('user_id', userId).maybeSingle()).then(({ data: row }) => {
      if (!active) return;
      const preferences = row ? normalizeDueAlertPreferences({ daysAhead: row.days_ahead, excludedAccountIds: row.excluded_account_ids, excludedCardIds: row.excluded_card_ids }) : localPreferences;
      const pending = pendingFinanceWrites(userId, 'finance_notification_preferences').at(-1)?.payload;
      const resolvedPreferences = pending ? normalizeDueAlertPreferences({ daysAhead: pending.days_ahead ?? preferences.daysAhead, excludedAccountIds: pending.excluded_account_ids ?? preferences.excludedAccountIds, excludedCardIds: pending.excluded_card_ids ?? preferences.excludedCardIds }) : preferences;
      loadedDuePreferences.current = resolvedPreferences;
      setSavedDuePreferences({ userId, preferences: resolvedPreferences });
      saveDueAlertPreferences(userId, resolvedPreferences);
      setDuePreferencesHydratedFor(userId);
    }, () => {
      if (!active) return;
      const pending = pendingFinanceWrites(userId, 'finance_notification_preferences').at(-1)?.payload;
      const preferences = pending ? normalizeDueAlertPreferences({ daysAhead: pending.days_ahead ?? localPreferences.daysAhead, excludedAccountIds: pending.excluded_account_ids ?? localPreferences.excludedAccountIds, excludedCardIds: pending.excluded_card_ids ?? localPreferences.excludedCardIds }) : localPreferences;
      loadedDuePreferences.current = preferences;
      setSavedDuePreferences({ userId, preferences });
      setDuePreferencesHydratedFor(userId);
    });
    return () => { active = false; };
  }, [userId]);
  function updateDueAlertPreferences(next: typeof defaultDueAlertPreferences) {
    setSavedDuePreferences({ userId, preferences: next });
    saveDueAlertPreferences(userId, next);
  }
  useEffect(() => {
    const client = supabase;
    if (!userId || !client || duePreferencesHydratedFor !== userId || savedDuePreferences.userId !== userId || !loadedDuePreferences.current || savedDuePreferences.preferences === loadedDuePreferences.current) return;
    const timer = window.setTimeout(() => {
      void queueFinanceUpsert(userId, { table: 'finance_notification_preferences', onConflict: 'user_id', payload: {
        user_id: userId,
        days_ahead: savedDuePreferences.preferences.daysAhead,
        excluded_account_ids: savedDuePreferences.preferences.excludedAccountIds,
        excluded_card_ids: savedDuePreferences.preferences.excludedCardIds,
      } }).then(saved => setDuePreferencesSyncMessage(saved ? '' : 'Preferências guardadas neste aparelho; serão sincronizadas quando a conexão voltar.'));
    }, 400);
    return () => window.clearTimeout(timer);
  }, [userId, duePreferencesHydratedFor, savedDuePreferences]);
  useEffect(() => {
    if (!userId) return;
    const retry = () => { void flushFinancePendingWrites(userId).then(saved => { if (saved) setDuePreferencesSyncMessage(''); }); };
    window.addEventListener('online', retry);
    retry();
    return () => window.removeEventListener('online', retry);
  }, [userId]);
  const [today] = useState(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()));
  const monthParameter=searchParams.get('month');
  const validMonthParameter=/^\d{4}-(0[1-9]|1[0-2])$/.test(monthParameter||'');
  const [monthState,setMonthState]=useState({parameter:monthParameter,value:validMonthParameter?monthParameter!:currentSaoPauloMonth()});
  const month=monthState.parameter===monthParameter?monthState.value:validMonthParameter?monthParameter!:monthState.value;
  const setMonth=(value:string)=>setMonthState({parameter:monthParameter,value});
  const [currency, setCurrency] = useState('BRL');
  const queryParameter=searchParams.get('q')||'';
  const [queryState,setQueryState]=useState({parameter:queryParameter,value:queryParameter});
  const query=queryState.parameter===queryParameter?queryState.value:queryParameter;
  const setQuery=(value:string)=>setQueryState({parameter:queryParameter,value});
  const [status, setStatus] = useState('todos');
  const [account, setAccount] = useState('todas');
  const [movementLimitRecord, setMovementLimitRecord] = useState({key:'',count:20});
  const cardParameter=searchParams.get('card')||'';
  const [cardState,setCardState]=useState({parameter:cardParameter,value:cardParameter});
  const cardToOpen=cardState.parameter===cardParameter?cardState.value:cardParameter;
  const setCardToOpen=(value:string)=>setCardState({parameter:cardParameter,value});
  const [cardReviewOnly, setCardReviewOnly] = useState(false);
  const [entryListFocus, setEntryListFocus] = useState<{ type: 'despesa' | 'receita'; status: 'pendente' | 'pago' } | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [financeSyncRecord,setFinanceSyncRecord]=useState<{userId?:string;loadAttempt:number;value:'idle'|'loading'|'saving'|'saved'|'error'}>({userId,loadAttempt,value:userId?'loading':'idle'});
  const financeSync=financeSyncRecord.userId===userId&&financeSyncRecord.loadAttempt===loadAttempt?financeSyncRecord.value:userId?'loading':'idle';
  const [financeErrorMessage,setFinanceErrorMessage]=useState('');
  const setFinanceSync=useCallback((value:'idle'|'loading'|'saving'|'saved'|'error')=>setFinanceSyncRecord({userId,loadAttempt,value}),[userId,loadAttempt]);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const [loadedSnapshotFor, setLoadedSnapshotFor] = useState<string | null>(null);
  const savedSnapshot = useRef<FinanceData | null>(null);
  const snapshotUpdatedAt = useRef<string|null>(null);
  const [snapshotUpdatedAtRecord,setSnapshotUpdatedAtRecord]=useState<{userId?:string;value:string|null}>({userId,value:null});
  const snapshotUpdatedAtLabel=snapshotUpdatedAtRecord.userId===userId?snapshotUpdatedAtRecord.value:null;
  const [financeConflict,setFinanceConflict]=useState<{remote:FinanceData;updatedAt:string|null}|null>(null);
  const ledger = useRef<HTMLElement>(null);
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const viewLabels: Record<typeof view, string> = { summary: 'Resumo e contas', budget: 'Orçamento', goals:'Plano financeiro', reports: 'Análises', investments: 'Patrimônio', exchange: 'Câmbio', cards: 'Faturas', installments: 'Parcelamentos', entries: 'Lançamentos', review: 'Revisão do mês', manage: 'Cadastros', reconciliation: 'Conciliação' };
  const financeViewGroups = [
    { title: 'Planejar', views: ['summary', 'budget', 'goals'] as const },
    { title: 'Acompanhar', views: ['reports', 'investments', 'exchange'] as const },
    { title: 'Movimentar', views: ['cards', 'installments', 'entries', 'review'] as const },
  ];
  const configurationView = view === 'manage' || view === 'reconciliation';
  useEffect(() => {
    const client = supabase;
    const currentUserId = userId;
    if (!currentUserId || !client) return;
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    const pendingAtStart = readPendingFinance(currentUserId);
    savedSnapshot.current = null;
    snapshotUpdatedAt.current=null;
    void Promise.resolve(client.from('finance_snapshots').select('state,updated_at').eq('user_id', currentUserId).abortSignal(controller.signal).maybeSingle())
      .then(async ({ data: row, error }) => {
        if (!active) return;
        setFinanceErrorMessage('');
        const pending = readPendingFinance(currentUserId);
        if (error && !pending && !pendingAtStart) { setFinanceSync('error'); return; }
        const { validateFinanceSnapshot } = await import('../data/backup');
        if (!active) return;
        const remote = row?.state ? { ...validateFinanceSnapshot(row.state), imported: true } : emptyFinance;
        const draft = pending ?? pendingAtStart;
        const pendingState=draft?parsePendingFinance(draft,validateFinanceSnapshot):null;
        const loaded = pendingState ? pendingState.state : remote;
        savedSnapshot.current = remote;
        snapshotUpdatedAt.current=row?.updated_at??null;
        setSnapshotUpdatedAtRecord({userId:currentUserId,value:row?.updated_at??null});
        setData(loaded);
        setLoadedSnapshotFor(currentUserId);
        if(pendingState&&row?.state&&JSON.stringify(pendingState.state)!==JSON.stringify(remote)&&pendingState.baseUpdatedAt!==row.updated_at){
          setFinanceConflict({remote,updatedAt:row.updated_at});setFinanceSync('error');
        }else if(pendingState&&row?.state&&JSON.stringify(pendingState.state)===JSON.stringify(remote)){
          try{localStorage.removeItem(pendingFinanceKey(currentUserId));}catch{/* The cloud copy is authoritative. */}
          setFinanceSync('saved');
        }else{setFinanceConflict(null);setFinanceSync('saved');}
      }).catch(() => active && setFinanceSync('error')).finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); };
  }, [userId, setData, setFinanceSync, loadAttempt]);
  useLayoutEffect(() => {
    const client = supabase;
    const currentUserId = userId;
    if (!currentUserId || !client || loadedSnapshotFor !== currentUserId || !savedSnapshot.current || data === savedSnapshot.current || financeConflict) return;
    let active = true;
    const firstPendingSerialized=JSON.stringify({tuudoPending:1,baseUpdatedAt:snapshotUpdatedAt.current,state:data});
    try { localStorage.setItem(pendingFinanceKey(currentUserId), firstPendingSerialized); } catch { /* Attempt remote save even when device storage is full. */ }
    setFinanceSync('saving');setFinanceErrorMessage('');
    void queueFinanceWrite(currentUserId, async () => {
      const { validateFinanceSnapshot } = await import('../data/backup');
      const validData = validateFinanceSnapshot(data);
      const baseUpdatedAt=snapshotUpdatedAt.current;
      const pendingSerialized=JSON.stringify({tuudoPending:1,baseUpdatedAt,state:data});
      try{localStorage.setItem(pendingFinanceKey(currentUserId),pendingSerialized);}catch{/* The queued snapshot remains available in memory. */}
      const write=baseUpdatedAt
        ?await client.from('finance_snapshots').update({schema_version:1,state:validData as unknown as Record<string,unknown>}).eq('user_id',currentUserId).eq('updated_at',baseUpdatedAt).abortSignal(AbortSignal.timeout(8000)).select('updated_at').maybeSingle()
        :await client.from('finance_snapshots').insert({user_id:currentUserId,schema_version:1,state:validData as unknown as Record<string,unknown>}).abortSignal(AbortSignal.timeout(8000)).select('updated_at').maybeSingle();
      if(write.error)throw write.error;
      if(!write.data){
        const latest=await client.from('finance_snapshots').select('state,updated_at').eq('user_id',currentUserId).abortSignal(AbortSignal.timeout(8000)).maybeSingle();
        if(latest.error)throw latest.error;
        const remote=latest.data?.state?{...validateFinanceSnapshot(latest.data.state),imported:true}:emptyFinance;
        setFinanceConflict({remote,updatedAt:latest.data?.updated_at??null});setFinanceSync('error');
        throw new Error('A conta financeira mudou em outro aparelho. Suas alterações locais foram preservadas para comparação.');
      }
      snapshotUpdatedAt.current=write.data.updated_at;
      setSnapshotUpdatedAtRecord({userId,value:write.data.updated_at});
      try {
        if (readPendingFinance(currentUserId) === pendingSerialized) localStorage.removeItem(pendingFinanceKey(currentUserId));
      } catch { /* A later visit can retry a draft the browser retained. */ }
    }).then(() => {
      if (!active) return;
      savedSnapshot.current = data;
      setFinanceErrorMessage('');
      setFinanceSync('saved');
    }).catch((reason) => { if (active){setFinanceErrorMessage(reason instanceof Error?reason.message:'Não foi possível salvar as alterações. Confira sua conexão.');setFinanceSync('error');} });
    return () => { active = false; };
  }, [userId, data, loadedSnapshotFor, saveAttempt, setFinanceSync, financeConflict]);
  useEffect(() => {
    if (!userId) return;
    const retry = () => { if (readPendingFinance(userId)) setSaveAttempt(value => value + 1); };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [userId]);
  async function resolveFinanceConflict(choice:'local'|'account'){
    const client=supabase,currentUserId=userId,conflict=financeConflict;if(!client||!currentUserId||!conflict)return;
    setFinanceErrorMessage('');
    if(choice==='account'){
      savedSnapshot.current=conflict.remote;snapshotUpdatedAt.current=conflict.updatedAt;setSnapshotUpdatedAtRecord({userId,value:conflict.updatedAt});setData(conflict.remote);setFinanceConflict(null);
      try{localStorage.removeItem(pendingFinanceKey(currentUserId));}catch{/* The selected account copy is already available. */}
      setFinanceSync('saved');return;
    }
    setFinanceSync('saving');
    try{
      const {validateFinanceSnapshot}=await import('../data/backup');
      const validData=validateFinanceSnapshot(data);
      const write=conflict.updatedAt
        ?await client.from('finance_snapshots').update({schema_version:1,state:validData as unknown as Record<string,unknown>}).eq('user_id',currentUserId).eq('updated_at',conflict.updatedAt).abortSignal(AbortSignal.timeout(8000)).select('updated_at').maybeSingle()
        :await client.from('finance_snapshots').insert({user_id:currentUserId,schema_version:1,state:validData as unknown as Record<string,unknown>}).abortSignal(AbortSignal.timeout(8000)).select('updated_at').maybeSingle();
      if(write.error)throw write.error;
      if(!write.data)throw new Error('A conta mudou novamente. Atualize os dados e compare as versões.');
      snapshotUpdatedAt.current=write.data.updated_at;setSnapshotUpdatedAtRecord({userId,value:write.data.updated_at});savedSnapshot.current=data;setFinanceConflict(null);
      try{localStorage.removeItem(pendingFinanceKey(currentUserId));}catch{/* The cloud copy is authoritative. */}
      setFinanceSync('saved');
    }catch(reason){setFinanceSync('error');setFinanceConflict(conflict);setFinanceErrorMessage(reason instanceof Error?reason.message:'Não foi possível resolver a sincronização.');}
  }
  const isInvestmentAccount = (id: string, name: string) => {
    const account = data.accounts.find(item=>item.id===id);
    if (account?.isInvestment !== undefined) return account.isInvestment;
    return !/nubank/i.test(name) && (/nomad|rico/i.test(name) || data.investments?.some(item => item.accountId === id) === true ||
      data.investmentOperations?.some(item => item.accountId === id) === true);
  };
  const accounts = data.accounts.filter(a => a.currency === currency && !isInvestmentAccount(a.id, a.name));
  const visibleAccounts = data.accounts.filter(a => !a.archived);
  const everydayAccounts = visibleAccounts.filter(a => !isInvestmentAccount(a.id, a.name));
  const investmentAccounts = visibleAccounts.filter(a => isInvestmentAccount(a.id, a.name));
  const accountIds = new Set(accounts.filter(a => account === 'todas' || a.id === account).map(a => a.id));
  const monthly = data.movements.filter(m => m.date.startsWith(month) && accountIds.has(m.accountId));
  const totals = monthTotals(monthly);
  const personalIncome=monthly.filter(item=>item.type==='receita'&&!isReimbursementIncome(item)&&item.status==='pago').reduce((sum,item)=>sum+item.cents,0);
  const personalExpense=monthly.filter(item=>item.type==='despesa'&&!isReimbursableExpense(item)&&item.status==='pago').reduce((sum,item)=>sum+item.cents,0);
  const projection = projectBalance(data, month, accountIds);
  const dueAlerts = buildDueAlerts(data, today, currency, accountIds, dueAlertPreferences.daysAhead, new Set(dueAlertPreferences.excludedAccountIds), new Set(dueAlertPreferences.excludedCardIds));
  const needsCategoryCount = data.movements.filter(m => m.date.startsWith(month) && accountIds.has(m.accountId) && /^(outros?|sem categoria|sem classifica[cç][aã]o)$/i.test(m.category.trim())).length + data.charges.filter(charge => charge.month === month && /^(outros?|sem categoria|sem classifica[cç][aã]o)$/i.test(charge.category.trim())).length;
  const pendingCount = monthly.filter(m => m.status === 'pendente').length;
  const filtered = monthly.filter(m => (status === 'todos' || m.status === status) && `${m.title} ${m.category}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const movementListKey=JSON.stringify([month,currency,account,status,query]);
  const movementLimit=movementLimitRecord.key===movementListKey?movementLimitRecord.count:20;
  useEffect(()=>{if(movementLimitRecord.key===movementListKey)return;const timer=window.setTimeout(()=>setMovementLimitRecord({key:movementListKey,count:20}),0);return()=>window.clearTimeout(timer);},[movementListKey,movementLimitRecord.key]);
  function changeMonth(next:string) {setData(current=>materializeExpenseRecurring(materializeRecurring(current,shiftMonth(next,11)),shiftMonth(next,11)));setMonth(next);}
  function shift(delta: number) {
    const date = new Date(`${month}-15T12:00:00`);
    date.setMonth(date.getMonth() + delta);
    changeMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  }
  function selectView(next: typeof view, reviewCardCategories = false) {
    if (next !== 'cards') setCardToOpen('');
    setCardReviewOnly(next === 'cards' && reviewCardCategories);
    setEntryListFocus(null);
    setView(next);
    if (mobileMenu.current) mobileMenu.current.open = false;
  }
  function openDueAlert(alert: DueAlert) {
    if (alert.kind === 'card' && alert.cardMonth) {
      setMonth(alert.cardMonth);
      setCardToOpen(alert.cardId && data.cards.some(card => card.id === alert.cardId) ? alert.cardId : '');
      selectView('cards');
      return;
    }
    if (alert.accountId) { setAccount(alert.accountId); setCurrency(alert.currency); }
    setMonth(alert.dueDate.slice(0, 7));
    selectView('entries');
  }
  function openEntryList(type: 'despesa' | 'receita', status: 'pendente' | 'pago') {
    setEntryListFocus({ type, status });
    setView('entries');
    if (mobileMenu.current) mobileMenu.current.open = false;
  }
  function closeNewEntry() {
    setEntryOpen(false);
    if (initialView === 'quick') setSearchParams({ view: 'entries' }, { replace: true });
  }
  const snapshotReady = loadedSnapshotFor === (userId ?? null);
  if (!snapshotReady && financeSync === 'error') return <section className="finance-screen panel" role="alert"><h2>Não foi possível carregar seus dados financeiros</h2><p>Confira sua conexão e tente novamente.</p><button type="button" className="capture" onClick={() => setLoadAttempt(value => value + 1)}>Tentar novamente</button></section>;
  if (!snapshotReady || financeSync === 'loading') return <section className="finance-screen panel" role="status" aria-busy="true">Carregando seus dados financeiros…</section>;
  const snapshotTimestamp= snapshotUpdatedAtLabel ? Date.parse(snapshotUpdatedAtLabel) : Number.NaN;
  const snapshotIsStale=Number.isFinite(snapshotTimestamp)&&clockNow-snapshotTimestamp>24*60*60*1000;
  const snapshotTimeLabel=Number.isFinite(snapshotTimestamp)?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(snapshotTimestamp)):'';
  return <div className="finance-screen" aria-busy={financeSync === 'saving'}>
    {snapshotTimeLabel&&<p className="finance-sync-timestamp" data-stale={snapshotIsStale?'true':'false'} role="status">Dados sincronizados em {snapshotTimeLabel}{snapshotIsStale&&<strong> · dados desatualizados</strong>}</p>}
    {financeSync === 'saving' && <p className="finance-sync-message" role="status">Salvando alterações na sua conta…</p>}
    {financeConflict&&<div className="finance-sync-message" role="alert"><p>A conta foi alterada em outro aparelho. Suas alterações locais foram preservadas. Escolha qual versão manter.</p><div className="finance-conflict-actions"><button type="button" className="capture" onClick={()=>void resolveFinanceConflict('local')}>Manter alterações deste aparelho</button><button type="button" className="capture" onClick={()=>void resolveFinanceConflict('account')}>Usar versão da conta</button></div></div>}
    {financeSync === 'error' && loadedSnapshotFor === userId && !financeConflict && <p className="finance-sync-message" role="alert">{financeErrorMessage||'Não foi possível salvar as alterações. Confira sua conexão e tente novamente.'} <button type="button" className="capture" onClick={() => setSaveAttempt(value => value + 1)}>Tentar novamente</button></p>}
    {!configurationView && <><div className="finance-navigation"><nav className="finance-views" aria-label="Visões financeiras">{financeViewGroups.map(group=><div className="finance-view-group" key={group.title} aria-label={group.title}><span>{group.title}</span>{group.views.map(key=><button key={key} aria-pressed={view === key} onClick={() => selectView(key)}>{viewLabels[key]}</button>)}</div>)}</nav>{(view !== "entries" || entryListFocus) && <button type="button" className="primary finance-launch" onClick={()=>setEntryOpen(true)}><Plus size={18}/>Novo lançamento</button>}</div><details ref={mobileMenu} className="finance-mobile-menu"><summary><span>Finanças</span><b>{viewLabels[view]}</b><span aria-hidden="true">⌄</span></summary><div className="finance-mobile-menu-list">{financeViewGroups.map(group=><div className="finance-mobile-group" key={group.title}><span>{group.title}</span>{group.views.map(key => <button key={key} type="button" className={view === key ? 'active' : ''} onClick={() => selectView(key)}>{viewLabels[key]}</button>)}</div>)}</div></details></>}
    {view === 'reconciliation' ? <AccountReconciliation data={data} onChange={setData}/> : view === 'manage' ? <AccountManagement data={data} onChange={setData}/> : view === 'budget' ? <BudgetScreen data={data} month={month} currency={currency} userId={auth.session?.user.id} onMonthChange={shift} onMonthSelect={changeMonth}/> : view === 'goals' ? <FinancialGoalsScreen data={data} onChange={setData} month={month} currency={currency} accountIds={accountIds}/> : view === 'reports' ? <ReportsScreen data={data} month={month} currency={currency} userId={auth.session?.user.id}/> : view === 'investments' ? <InvestmentsScreen data={data} onChange={setData}/> : view === 'exchange' ? <ExchangeScreen data={data}/> : view === 'entries' || view === 'review' ? <EntriesScreen onNewEntry={()=>setEntryOpen(true)} data={data} month={month} currency={currency} accountFilter={account} focus={entryListFocus} initialQuery={query} reviewMode={view === 'review'} onBackToSummary={()=>{setEntryListFocus(null);setView('summary');}} onMonthChange={changeMonth} onChange={setData} onOpenCards={(reviewOnly=false)=>{setCardToOpen('');selectView('cards',reviewOnly);}}/> : view === 'installments' ? <InstallmentsScreen data={data} currentMonth={currentSaoPauloMonth()} onOpenInvoice={(cardId,invoiceMonth)=>{setCardToOpen(cardId);setMonth(invoiceMonth);selectView('cards');}}/> : view === 'cards' ? <CardsScreen key={data.cards.map(c => c.id).join(',')+cardToOpen+String(cardReviewOnly)} initialCardId={cardToOpen} reviewCategoryOnly={cardReviewOnly} data={data} month={month} onMonthChange={changeMonth} onChange={setData}/> : <>
    <div className="finance-period"><div><span className="eyebrow">SEU MÊS EM PERSPECTIVA</span><div className="finance-month"><button type="button" aria-label="Mês anterior" onClick={() => shift(-1)}><ChevronLeft size={20}/></button><FinanceMonthPicker month={month} onChange={changeMonth} className="finance-month-choice-title"/><button type="button" aria-label="Próximo mês" onClick={() => shift(1)}><ChevronRight size={20}/></button></div></div><div className="finance-global-filters"><label>Conta<select aria-label="Conta" value={account} onChange={e => setAccount(e.target.value)}><option value="todas">Todas as contas</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Moeda<select aria-label="Moeda" value={currency} onChange={e => {setCurrency(e.target.value);setAccount('todas');}}>{[...new Set(['BRL', ...data.accounts.map(a => a.currency)])].map(c => <option key={c}>{c}</option>)}</select></label></div></div>
    <details className="finance-market-details"><summary><span className="finance-market-icon"><Headphones size={19}/></span><span className="finance-market-label"><strong>Investimentos em Foco</strong><small>Podcast sobre mercados e economia</small></span><ChevronDown className="finance-market-chevron" size={18} aria-hidden="true"/></summary><Link className="finance-podcast-link" to="/podcast"><Headphones size={18}/><span>Abrir episódios</span><ArrowUpRight size={16}/></Link></details>
    <section className="finance-accounts" aria-label="Saldos das contas"><div className="finance-section-title"><h2>Onde seu dinheiro está</h2><span>Saldos cadastrados · cada conta na própria moeda</span></div>{everydayAccounts.length ? <div className="finance-account-grid">{everydayAccounts.map(a => <article key={a.id}><button type="button" className="card-open-target" aria-label={'Ver movimentações de '+a.name} onClick={()=>{setCurrency(a.currency);setAccount(a.id);setQuery('');setStatus('todos');ledger.current?.focus();ledger.current?.scrollIntoView({block:'start'});}}/><Wallet size={19}/><span>{a.name}</span><strong><MoneyValue cents={a.balance} currency={a.currency} /></strong><small className="account-card-link">Ver movimentações →</small></article>)}</div> : <p className="finance-empty-accounts">Nenhuma conta cadastrada ainda. Adicione uma conta em Cadastros para acompanhar seus saldos.</p>}{investmentAccounts.length>0&&<><div className="finance-section-title investment-cash-heading"><h3>Caixa para investimentos</h3><span>Dividendos e transferências disponíveis para investir</span></div><div className="finance-account-grid investment-cash-grid">{investmentAccounts.map(a => <article key={a.id}><button type="button" className="card-open-target" aria-label={'Ver caixa de investimentos de '+a.name} onClick={()=>setView('investments')}/><Wallet size={19}/><span>{a.name}</span><strong><MoneyValue cents={a.balance} currency={a.currency} /></strong><small className="account-card-link">Saldo disponível para investir · {a.currency}</small></article>)}</div></>}</section>
    <section className="finance-projection" aria-label="Projeção do saldo">
      <div className="finance-projection-main"><h2>Saldo projetado no fim do mês</h2>{projection ? <strong><MoneyValue cents={projection.projected} currency={currency} /></strong> : <p className="projection-unavailable">Projeção indisponível porque não há uma data-base de saldo registrada. Atualize os saldos em Contas para habilitá-la.</p>}<p className="projection-context">{account === 'todas' ? 'Todas as contas' : accounts.find(a => a.id === account)?.name} · {currency}</p></div>
      <details className="projection-calculation"><summary><span>Como chegamos a esse saldo</span><ChevronDown size={17} aria-hidden="true"/></summary>{projection ? <><p className="projection-explanation">Base: saldos de {data.balanceDate?.split('-').reverse().join('/')}. Inclui pendências atrasadas e as previstas até o fim do mês selecionado.</p><dl><div><dt>Saldo das contas selecionadas</dt><dd><MoneyValue cents={projection.balance} currency={currency} /></dd></div><div><dt>+ A receber até o fim do mês</dt><dd><MoneyValue cents={projection.receivable} currency={currency} /></dd></div><div><dt>− A pagar até o fim do mês</dt><dd><MoneyValue cents={projection.payable} currency={currency} /></dd></div><div><dt>− Faturas ainda sem lançamento de pagamento</dt><dd><MoneyValue cents={projection.cardPayable} currency={currency} /></dd></div>{(projection.transferIn > 0 || projection.transferOut > 0) && <><div><dt>+ Transferências a receber</dt><dd><MoneyValue cents={projection.transferIn} currency={currency} /></dd></div><div><dt>− Transferências a enviar</dt><dd><MoneyValue cents={projection.transferOut} currency={currency} /></dd></div></>}</dl><p className={`projection-status${projection.unassignedInvoices > 0 ? ' has-warning' : ''}`} role="status">{projection.unassignedInvoices > 0 ? `${projection.unassignedInvoices} ${projection.unassignedInvoices===1?'fatura':'faturas'} em aberto sem conta definida: projeção incompleta. Defina a conta em Faturas.` : 'Faturas com conta definida consideradas, sem repetir pagamentos vinculados.'}</p></> : <p className="projection-explanation">A projeção depende da data-base registrada para os saldos.</p>}</details>
      {projection && <ProjectedBalanceChart data={data} month={month} currency={currency} accountIds={accountIds}/>}
      <details className="finance-help"><summary>O que esta projeção considera</summary><p>Inclui pendências atrasadas e previstas até o fim do mês e faturas com conta definida, descontados os pagamentos vinculados. Créditos excedentes não aumentam o saldo da conta. Câmbio e investimentos exigem revisão separada.</p></details>
    </section>
    <section className="finance-review-cta"><div><span className="eyebrow">ANTES DE FECHAR O MÊS</span><h2>Confira seus lançamentos</h2><p>{needsCategoryCount} {needsCategoryCount===1?'item':'itens'} em “Outros” ou sem categoria · {pendingCount} {pendingCount===1?'pendência':'pendências'} nas contas.</p></div><button type="button" className="capture" onClick={()=>selectView('review')}>Abrir revisão do mês</button></section>
    <CashFlowWindow data={data} today={today} currency={currency} accountIds={accountIds}/>
    <div className="finance-summary">
      <section className="finance-result"><span className="eyebrow">RESULTADO PESSOAL DO MÊS</span><strong><MoneyValue cents={personalIncome-personalExpense} currency={currency} /></strong><p>Entradas e gastos pessoais realizados; reembolsos e despesas reembolsáveis ficam fora desta conta.</p><div><button type="button" className="finance-result-link" onClick={()=>openEntryList('receita','pago')}><ArrowDownLeft size={18}/> Entradas pessoais<b><MoneyValue cents={personalIncome} currency={currency} /></b><i className="finance-flow-bar income" style={{width:`${personalIncome/Math.max(1,personalIncome,personalExpense)*100}%`}} aria-hidden="true"/></button><button type="button" className="finance-result-link" onClick={()=>openEntryList('despesa','pago')}><ArrowUpRight size={18}/> Gastos pessoais<b><MoneyValue cents={personalExpense} currency={currency} /></b><i className="finance-flow-bar expense" style={{width:`${personalExpense/Math.max(1,personalIncome,personalExpense)*100}%`}} aria-hidden="true"/></button></div></section>
      <section className="panel finance-pending"><span className="eyebrow">AINDA NESTE MÊS</span><h3>O que está previsto</h3><dl><div><dt><button type="button" onClick={()=>openEntryList('despesa','pendente')}>A pagar</button></dt><dd><button type="button" onClick={()=>openEntryList('despesa','pendente')}><MoneyValue cents={totals.payable} currency={currency} /></button></dd></div><div><dt><button type="button" onClick={()=>openEntryList('receita','pendente')}>A receber</button></dt><dd><button type="button" onClick={()=>openEntryList('receita','pendente')}><MoneyValue cents={totals.receivable} currency={currency} /></button></dd></div></dl><p>Fluxo de caixa previsto, incluindo reembolsos a receber. Eles não entram na divisão da renda pessoal.</p></section>
    </div>
    <DueAlerts alerts={dueAlerts} data={data} currency={currency} preferences={dueAlertPreferences} userId={userId} onPreferencesChange={updateDueAlertPreferences} onChange={setData} onOpen={openDueAlert}/>{duePreferencesSyncMessage&&<p className="budget-sync-error" role="status">{duePreferencesSyncMessage}</p>}
    <section ref={ledger} tabIndex={-1} aria-labelledby="account-ledger-title" className="panel finance-ledger"><div className="finance-section-title"><h2 id="account-ledger-title">{account === 'todas' ? 'Movimentações' : 'Movimentações · '+accounts.find(a=>a.id===account)?.name}</h2>{account!=='todas'&&<button className="capture" onClick={()=>{setAccount('todas');setQuery('');setStatus('todos');}}>Ver todas as contas</button>}<span>{Math.min(filtered.length,movementLimit)} de {filtered.length} filtradas · {monthly.length} no mês</span></div><div className="finance-filters"><label className="finance-search"><Search size={17}/><input aria-label="Buscar movimentações" placeholder="Buscar descrição ou categoria" value={query} onChange={e => setQuery(e.target.value)}/></label><label>Situação<select aria-label="Situação" value={status} onChange={e => setStatus(e.target.value)}><option value="todos">Todas</option><option value="pago">Pago / recebido</option><option value="pendente">Pendente</option></select></label></div>
    <p className="finance-scope">Esta etapa mostra receitas e despesas das contas. Compras de cartão ficam em Faturas. Transferências, câmbio e investimentos não são somados nesta lista.</p>
    <div className="finance-list">{filtered.slice(0, movementLimit).map(m => <article key={m.id} className="finance-movement"><span className={'finance-direction ' + m.type}>{m.type === 'receita' ? <ArrowDownLeft size={19}/> : <ArrowUpRight size={19}/>}</span><div className="finance-description"><h3>{m.title}</h3><p>{m.date.slice(8, 10)}/{m.date.slice(5, 7)} · {m.category} · {accounts.find(a => a.id === m.accountId)?.name}</p>{m.notes&&<small className="finance-movement-note">Nota: {m.notes}</small>}</div><div className="finance-value"><strong>{m.type === 'despesa' ? '−' : '+'} <MoneyValue cents={m.cents} currency={currency} /></strong><span className={m.status === 'pendente' ? 'pending' : ''}>{m.status === 'pendente' ? 'Pendente' : m.type === 'receita' ? 'Recebido' : 'Pago'}</span></div></article>)}</div>
    {!filtered.length && <p className="finance-empty">Nenhuma movimentação com esses filtros. Escolha outro mês, conta ou termo de busca.</p>}{movementLimit<filtered.length&&<button type="button" className="capture" onClick={()=>setMovementLimitRecord(record=>({key:movementListKey,count:(record.key===movementListKey?record.count:20)+20}))}>Carregar mais movimentações ({Math.min(20,filtered.length-movementLimit)})</button>}
    </section>
    </>}
    {entryOpen && <EntryForm data={data} entry={null} onClose={closeNewEntry}
      onSave={value => {
        setData(value.recurring ? createRecurringExpense(data, value) : saveEntry(data, value));
        setMonth(value.date.slice(0, 7));
        selectView('entries');
        closeNewEntry();
      }}
      onSaveCard={value => {
        setData(saveCardPurchase(data, value));
        setMonth(value.month);
        setCardToOpen(value.cardId);
        selectView('cards');
        setEntryOpen(false);
        if (initialView === 'quick') setSearchParams({view:'cards'}, {replace:true});
      }}
    />}
  </div>;
}
