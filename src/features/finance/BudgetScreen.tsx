import { useEffect, useMemo, useState } from 'react';
import { Check, Pencil, Plus, Target } from 'lucide-react';
import { money, type FinanceData } from './finance-data';
import { supabase } from '../../lib/supabase';

type BudgetScreenProps = { data: FinanceData; month: string; currency: string; userId?: string };
type BudgetMap = Record<string, number>;

export function BudgetScreen({ data, month, currency, userId }: BudgetScreenProps) {
  const [budgets, setBudgets] = useState<BudgetMap>({});
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [newCategory, setNewCategory] = useState('');

  useEffect(() => {
    let active = true;
    if (!userId || !supabase) return () => { active = false; };
    setSyncing(true); setSyncError('');
    void Promise.resolve(supabase.from('category_budgets').select('category,limit_cents').eq('user_id', userId).eq('month', `${month}-01`))
      .then(({ data: rows, error }) => {
        if (!active) return;
        if (error) { setSyncError('Não foi possível carregar seus limites.'); return; }
        const next = Object.fromEntries((rows ?? []).map(row => [row.category, Number(row.limit_cents)]));
        setBudgets(current => ({ ...current, ...next }));
      }).catch(() => active && setSyncError('Não foi possível carregar seus limites.'))
      .finally(() => active && setSyncing(false));
    return () => { active = false; };
  }, [month, userId]);

  const rows = useMemo(() => {
    const categories = new Set(Object.keys(budgets));
    data.movements.filter(m => m.date.startsWith(month) && m.type === 'despesa').forEach(m => categories.add(m.category));
    data.charges.filter(c => c.month === month && c.status !== 'paga').forEach(c => categories.add(c.category));
    return [...categories].map(category => {
      const cash = data.movements.filter(m => m.date.startsWith(month) && m.type === 'despesa' && m.category === category).reduce((n, m) => n + m.cents, 0);
      const card = data.charges.filter(c => c.month === month && c.category === category && c.status !== 'paga').reduce((n, c) => n + c.cents, 0);
      const spent = cash + card;
      const limit = budgets[category] || 0;
      return { category, spent, limit, remaining: limit - spent, percent: limit ? Math.min(100, Math.round(spent / limit * 100)) : 0 };
    }).sort((a, b) => b.spent - a.spent || a.category.localeCompare(b.category));
  }, [budgets, data, month]);

  const totalLimit = rows.reduce((n, row) => n + row.limit, 0);
  const totalSpent = rows.reduce((n, row) => n + row.spent, 0);
  const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(`${month}-15T12:00:00`));
  function save(category: string) {
    const cents = Math.round(Number(draft.replace(',', '.')) * 100);
    if (!Number.isFinite(cents) || cents < 0) return;
    setBudgets(current => ({ ...current, [category]: cents }));
    if (userId && supabase) {
      setSyncing(true); setSyncError('');
      void Promise.resolve(supabase.from('category_budgets').upsert({ user_id: userId, month: `${month}-01`, category, limit_cents: cents }, { onConflict: 'user_id,month,category' }))
        .then(({ error }) => { if (error) setSyncError('Não foi possível salvar o limite na sua conta.'); })
        .catch(() => setSyncError('Não foi possível salvar o limite na sua conta.'))
        .finally(() => setSyncing(false));
    }
    setEditing(null);
  }
  function addCategory() {
    const name = newCategory.trim();
    if (!name || budgets[name] !== undefined) return;
    setBudgets(current => ({ ...current, [name]: 0 }));
    if (userId && supabase) {
      setSyncing(true); setSyncError('');
      void Promise.resolve(supabase.from('category_budgets').upsert({ user_id: userId, month: `${month}-01`, category: name, limit_cents: 0 }, { onConflict: 'user_id,month,category' }))
        .then(({ error }) => { if (error) setSyncError('Não foi possível salvar a categoria na sua conta.'); })
        .catch(() => setSyncError('Não foi possível salvar a categoria na sua conta.'))
        .finally(() => setSyncing(false));
    }
    setNewCategory('');
  }

  return <section className="budget-screen" aria-labelledby="budget-title">
    <div className="budget-hero">
      <div><span className="eyebrow">PLANO DO MÊS</span><h2 id="budget-title">Seu orçamento em {monthLabel}</h2><p>Defina limites que façam sentido para sua rotina. O TUUDO acompanha o que já saiu e o que está previsto.</p></div>
      <div className="budget-hero-mark" aria-hidden="true"><Target size={27}/><strong>{totalLimit ? `${Math.round(totalSpent / totalLimit * 100)}%` : '—'}</strong><span>utilizado</span></div>
    </div>
    <div className="budget-overview"><div><span>Planejado</span><strong>{money(totalLimit, currency)}</strong></div><div><span>Comprometido</span><strong>{money(totalSpent, currency)}</strong></div><div><span>Disponível</span><strong className={totalLimit - totalSpent < 0 ? 'budget-negative' : ''}>{money(totalLimit - totalSpent, currency)}</strong></div></div>
    <div className="budget-head"><div><h3>Limites por categoria</h3><p>Cartão e conta entram juntos para você não contar o mesmo gasto duas vezes.</p></div><label className="budget-add"><input aria-label="Nova categoria" placeholder="Nova categoria" value={newCategory} onChange={e => setNewCategory(e.target.value)} onKeyDown={e => e.key === 'Enter' && addCategory()}/><button type="button" onClick={addCategory} aria-label="Adicionar categoria"><Plus size={18}/></button></label></div>
    <div className="budget-list">{rows.map(row => <article className="budget-row" key={row.category}><div className="budget-row-top"><div><h4>{row.category}</h4><span>{row.limit ? `${money(row.spent, currency)} de ${money(row.limit, currency)}` : 'Defina um limite para acompanhar'}</span></div>{editing === row.category ? <div className="budget-edit"><label><span className="sr-only">Limite de {row.category}</span><input autoFocus inputMode="decimal" value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => e.key === 'Enter' && save(row.category)} placeholder="0,00"/></label><button type="button" onClick={() => save(row.category)} aria-label={`Salvar limite de ${row.category}`}><Check size={16}/></button></div> : <button type="button" className="budget-pencil" onClick={() => { setEditing(row.category); setDraft(row.limit ? (row.limit / 100).toFixed(2).replace('.', ',') : ''); }} aria-label={`Editar limite de ${row.category}`}><Pencil size={16}/></button>}</div><div className="budget-track" aria-label={`${row.percent}% utilizado`}><span className={row.percent >= 100 ? 'over' : row.percent >= 80 ? 'near' : ''} style={{ width: `${row.percent}%` }}/></div><div className="budget-row-bottom"><span>{row.limit === 0 ? 'Sem limite' : row.remaining < 0 ? `Acima em ${money(Math.abs(row.remaining), currency)}` : `Restam ${money(row.remaining, currency)}`}</span><b>{row.percent}%</b></div></article>)}</div>
    {syncError && <p className="budget-sync-error" role="alert">{syncError}</p>}
    <p className="budget-note"><Target size={16}/> {userId ? (syncing ? 'Salvando seus limites…' : 'Seus limites ficam salvos na sua conta TUUDO.') : 'Entre na sua conta para manter seus limites salvos.'} O orçamento não altera lançamentos, faturas ou saldos.</p>
  </section>;
}
