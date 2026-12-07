import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Target } from 'lucide-react';
import { type FinanceData } from './finance-data';
import { budgetSpendingByCategory } from './reports-data';
import { supabase } from '../../lib/supabase';
import { FinanceMonthPicker } from './FinanceMonthPicker';
import { flushFinancePendingWrites, pendingFinanceWrites, queueFinanceUpsert } from './finance-pending-writes';
import { MoneyValue } from './MoneyValue';

type BudgetScreenProps = { data: FinanceData; month: string; currency: string; userId?: string; onMonthChange?: (delta:number)=>void; onMonthSelect?: (month:string)=>void };
type BudgetMap = Record<string, number>;
const emptyBudgetMap: BudgetMap = {};

export function BudgetScreen({ data, month, currency, userId, onMonthChange, onMonthSelect }: BudgetScreenProps) {
  const [budgetState, setBudgetState] = useState<Record<string, BudgetMap>>({});
  const [loadedBudgetKeys, setLoadedBudgetKeys] = useState<Set<string>>(()=>new Set());
  const [syncing, setSyncing] = useState(false);
  const [syncErrorState, setSyncErrorState] = useState<{key:string;message:string}>({key:'',message:''});
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [budgetAlertsEnabled, setBudgetAlertsEnabled] = useState(false);
  const [budgetAlertThreshold, setBudgetAlertThreshold] = useState(80);
  const [budgetAlertSaving, setBudgetAlertSaving] = useState(false);
  const [notificationBase, setNotificationBase] = useState({ days_ahead: 14, excluded_account_ids: [] as string[], excluded_card_ids: [] as string[] });
  const budgetKey = `${userId || 'demo'}:${month}:${currency}`;
  const budgets = budgetState[budgetKey] || emptyBudgetMap;
  const loadingBudgets = Boolean(userId && !loadedBudgetKeys.has(budgetKey));
  const syncError = syncErrorState.key===budgetKey?syncErrorState.message:'';

  useEffect(() => {
    let active = true;
    if (!userId || !supabase) return () => { active = false; };
    void Promise.resolve(supabase.from('category_budgets').select('category,limit_cents').eq('user_id', userId).eq('month', `${month}-01`).eq('currency', currency))
      .then(({ data: rows, error }) => {
        if (!active) return;
        if (error) { setSyncErrorState({key:budgetKey,message:'Não foi possível carregar seus limites.'}); return; }
        const next = Object.fromEntries((rows ?? []).map(row => [row.category, Number(row.limit_cents)]));
        for (const queued of pendingFinanceWrites(userId, 'category_budgets')) {
          const payload = queued.payload;
          if (payload.month === `${month}-01` && payload.currency === currency && typeof payload.category === 'string' && typeof payload.limit_cents === 'number') next[payload.category] = payload.limit_cents;
        }
        setSyncErrorState({key:budgetKey,message:''});
        setBudgetState(current => ({ ...current, [budgetKey]: next }));
        setLoadedBudgetKeys(current=>new Set(current).add(budgetKey));
      }).catch(() => active && setSyncErrorState({key:budgetKey,message:'Não foi possível carregar seus limites.'}))
      .finally(() => active && setLoadedBudgetKeys(current=>new Set(current).add(budgetKey)));
    return () => { active = false; };
  }, [budgetKey, currency, month, userId]);

  useEffect(() => {
    if (!userId) return;
    const retry = () => { void flushFinancePendingWrites(userId).then(ok => { if (ok) setSyncErrorState(current => current.key === budgetKey ? { key: budgetKey, message: '' } : current); }); };
    window.addEventListener('online', retry);
    retry();
    return () => window.removeEventListener('online', retry);
  }, [budgetKey, userId]);

  useEffect(() => {
    let active = true;
    if (!userId || !supabase) return () => { active = false; };
    const applyPreferences = (row?: { days_ahead: number; excluded_account_ids: string[]; excluded_card_ids: string[]; budget_alerts_enabled: boolean; budget_alert_threshold: number } | null) => {
      if (!active) return;
      const pending = pendingFinanceWrites(userId, 'finance_notification_preferences').at(-1)?.payload;
      setNotificationBase({ days_ahead: Number(pending?.days_ahead ?? row?.days_ahead ?? 14), excluded_account_ids: (pending?.excluded_account_ids ?? row?.excluded_account_ids ?? []) as string[], excluded_card_ids: (pending?.excluded_card_ids ?? row?.excluded_card_ids ?? []) as string[] });
      setBudgetAlertsEnabled(Boolean(pending?.budget_alerts_enabled ?? row?.budget_alerts_enabled ?? false));
      setBudgetAlertThreshold(Number(pending?.budget_alert_threshold ?? row?.budget_alert_threshold ?? 80));
    };
    void Promise.resolve(supabase.from('finance_notification_preferences').select('days_ahead,excluded_account_ids,excluded_card_ids,budget_alerts_enabled,budget_alert_threshold').eq('user_id', userId).maybeSingle()).then(({ data }) => {
      applyPreferences(data);
    }).catch(() => applyPreferences(null));
    return () => { active = false; };
  }, [userId]);

  async function saveBudgetAlertPreferences(enabled: boolean, threshold = budgetAlertThreshold) {
    if (!userId || !supabase) return;
    setBudgetAlertSaving(true);
    const saved = await queueFinanceUpsert(userId, { table: 'finance_notification_preferences', onConflict: 'user_id', payload: { user_id: userId, ...notificationBase, budget_alerts_enabled: enabled, budget_alert_threshold: threshold } });
    setBudgetAlertSaving(false);
    if (!saved) setSyncErrorState({ key: budgetKey, message: 'Alteração guardada neste aparelho; será sincronizada quando a conexão voltar.' });
    else setSyncErrorState({ key: budgetKey, message: '' });
    setBudgetAlertsEnabled(enabled); setBudgetAlertThreshold(threshold);
  }

  const rows = useMemo(() => {
    const spending = budgetSpendingByCategory(data, month, currency);
    const categories = new Set(Object.keys(budgets));
    spending.forEach((_, category) => categories.add(category));
    return [...categories].map(category => {
      const spent = spending.get(category) || 0;
      const limit = budgets[category] || 0;
      return { category, spent, limit, remaining: limit - spent, percent: limit ? Math.min(100, Math.round(spent / limit * 100)) : 0 };
    }).sort((a, b) => b.spent - a.spent || a.category.localeCompare(b.category));
  }, [budgets, currency, data, month]);

  const totalLimit = rows.reduce((n, row) => n + row.limit, 0);
  const totalSpent = rows.reduce((n, row) => n + row.spent, 0);
  function save(category: string) {
    const cents = Math.round(Number(draft.replace(',', '.')) * 100);
    if (!Number.isFinite(cents) || cents < 0) return;
    setBudgetState(current => ({ ...current, [budgetKey]: { ...(current[budgetKey] || {}), [category]: cents } }));
    if (userId && supabase) {
      setSyncErrorState({key:budgetKey,message:''});
      setSyncing(true);
      void queueFinanceUpsert(userId, { table: 'category_budgets', onConflict: 'user_id,month,currency,category', payload: { user_id: userId, month: `${month}-01`, currency, category, limit_cents: cents } })
        .then(saved => setSyncErrorState({key:budgetKey,message:saved?'':'Alteração guardada neste aparelho; será sincronizada quando a conexão voltar.'}))
        .finally(() => setSyncing(false));
    }
    setEditing(null);
  }
  function addCategory() {
    const name = newCategory.trim();
    if (!name || budgets[name] !== undefined) return;
    setBudgetState(current => ({ ...current, [budgetKey]: { ...(current[budgetKey] || {}), [name]: 0 } }));
    if (userId && supabase) {
      setSyncErrorState({key:budgetKey,message:''});
      setSyncing(true);
      void queueFinanceUpsert(userId, { table: 'category_budgets', onConflict: 'user_id,month,currency,category', payload: { user_id: userId, month: `${month}-01`, currency, category: name, limit_cents: 0 } })
        .then(saved => setSyncErrorState({key:budgetKey,message:saved?'':'Alteração guardada neste aparelho; será sincronizada quando a conexão voltar.'}))
        .finally(() => setSyncing(false));
    }
    setNewCategory('');
  }

  return <section className="budget-screen" aria-labelledby="budget-title">
    <div className="budget-hero">
      <div><span className="eyebrow">Plano do mês</span><h2 id="budget-title">Seu orçamento</h2><p>Defina quanto quer gastar por categoria e acompanhe o progresso.</p><div className="budget-month-picker"><button type="button" aria-label="Mês anterior" onClick={()=>onMonthChange?.(-1)}><ChevronLeft size={18}/></button><FinanceMonthPicker month={month} onChange={value=>onMonthSelect?.(value)}/><button type="button" aria-label="Próximo mês" onClick={()=>onMonthChange?.(1)}><ChevronRight size={18}/></button></div></div>
      <div className="budget-hero-mark" aria-hidden="true"><Target size={27}/><strong>{totalLimit ? `${Math.round(totalSpent / totalLimit * 100)}%` : '—'}</strong><span>utilizado</span></div>
    </div>
    <div className="budget-overview"><div><span>Planejado</span><strong><MoneyValue cents={totalLimit} currency={currency} /></strong></div><div><span>Comprometido</span><strong><MoneyValue cents={totalSpent} currency={currency} /></strong></div><div><span>Disponível</span><strong className={totalLimit - totalSpent < 0 ? 'budget-negative' : ''}><MoneyValue cents={totalLimit - totalSpent} currency={currency} /></strong></div></div>
    <div className="budget-head"><div><h3>Limites por categoria</h3><p>Cartão e conta entram juntos para você não contar o mesmo gasto duas vezes.</p></div><label className="budget-add"><input aria-label="Nova categoria" placeholder="Nova categoria" value={newCategory} onChange={e => setNewCategory(e.target.value)} onKeyDown={e => e.key === 'Enter' && addCategory()}/><button type="button" onClick={addCategory} aria-label="Adicionar categoria"><Plus size={18}/></button></label></div>
    <div className="budget-list">{rows.map(row => <article className={`budget-row${row.limit>0&&row.percent>=100?' budget-over-limit':row.limit>0&&row.percent>=80?' budget-near-limit':''}`} key={row.category}><div className="budget-row-top"><div><h4>{row.category}</h4><span>{row.limit ? <><MoneyValue cents={row.spent} currency={currency}/> de <MoneyValue cents={row.limit} currency={currency}/></> : 'Defina um limite para acompanhar'}</span></div>{editing === row.category ? <div className="budget-edit"><label><span className="sr-only">Limite de {row.category}</span><input autoFocus inputMode="decimal" value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => e.key === 'Enter' && save(row.category)} placeholder="0,00"/></label><button type="button" onClick={() => save(row.category)} aria-label={`Salvar limite de ${row.category}`}><Check size={16}/></button></div> : <button type="button" className="budget-pencil" onClick={() => { setEditing(row.category); setDraft(row.limit ? (row.limit / 100).toFixed(2).replace('.', ',') : ''); }} aria-label={`Editar limite de ${row.category}`}><Pencil size={16}/></button>}</div><div className="budget-track" aria-label={`${row.percent}% utilizado`}><span className={row.percent >= 100 ? 'over' : row.percent >= 80 ? 'near' : ''} style={{ width: `${row.percent}%` }}/></div><div className="budget-row-bottom"><span>{row.limit === 0 ? 'Sem limite' : row.remaining < 0 ? <>Acima em <MoneyValue cents={Math.abs(row.remaining)} currency={currency}/></> : <>Restam <MoneyValue cents={row.remaining} currency={currency}/></>}</span><b>{row.limit>=0?`${row.percent}%`:''}</b></div>{row.limit>0&&row.percent>=100?<span className="budget-status">Limite ultrapassado</span>:row.limit>0&&row.percent>=80?<span className="budget-status">Quase no limite</span>:null}</article>)}</div>
    {userId && <section className="budget-push-settings" aria-label="Alertas de orçamento"><div><h3>Avisar quando chegar perto do limite</h3><p>Receba um aviso no aparelho quando uma categoria atingir o percentual escolhido. Um aviso por categoria a cada mês.</p></div><label className="budget-alert-toggle"><input type="checkbox" checked={budgetAlertsEnabled} disabled={budgetAlertSaving} onChange={event => void saveBudgetAlertPreferences(event.target.checked)}/><span>{budgetAlertsEnabled ? 'Ativado' : 'Desativado'}</span></label><label className="budget-alert-threshold">Avisar em<select value={budgetAlertThreshold} disabled={budgetAlertSaving} onChange={event => void saveBudgetAlertPreferences(budgetAlertsEnabled, Number(event.target.value))}><option value={80}>80% do limite</option><option value={90}>90% do limite</option><option value={100}>100% do limite</option></select></label></section>}
    {syncError && <p className="budget-sync-error" role="alert">{syncError}</p>}
    <p className="budget-note"><Target size={16}/> {userId ? (syncing ? 'Salvando seus limites…' : loadingBudgets ? 'Carregando seus limites…' : 'Seus limites ficam salvos na sua conta TUUDO.') : 'Entre na sua conta para manter seus limites salvos.'} O orçamento não altera lançamentos, faturas ou saldos.</p>
  </section>;
}
