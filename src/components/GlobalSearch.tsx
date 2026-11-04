import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, CreditCard, Dumbbell, Search, Wallet, X } from 'lucide-react';
import { useAuth } from '../features/auth/auth-state';
import type { Task } from '../features/tasks/useTasks';
import { useAgendaEvents } from '../features/calendar/useAgendaEvents';
import type { CalendarEvent } from '../features/calendar/google-calendar';
import { useTrainingPlan } from '../features/workouts/use-training-plan';
import { validateFinanceSnapshot } from '../features/data/backup';
import type { FinanceData } from '../features/finance/finance-data';
import { supabase } from '../lib/supabase';

type Result = { title: string; detail: string; path: string; group: string };
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');

export function GlobalSearch({ open, onClose, tasks, googleEvents = [] }: { open: boolean; onClose: () => void; tasks: Task[]; googleEvents?: CalendarEvent[] }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const userId = auth.session?.user.id;
  const agenda = useAgendaEvents(userId);
  const { plan } = useTrainingPlan(userId);
  const [finance, setFinance] = useState<FinanceData | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open || !userId || !supabase) return;
    let active = true;
    void supabase.from('finance_snapshots').select('state').eq('user_id', userId).maybeSingle().then(({ data }) => {
      if (!active) return;
      try { setFinance(data?.state ? validateFinanceSnapshot(data.state) : null); } catch { setFinance(null); }
    });
    return () => { active = false; };
  }, [open, userId]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open, onClose]);

  const results = useMemo(() => {
    const all: Result[] = [
      { title: 'Hoje', detail: 'Resumo, tarefas e agenda', path: '/', group: 'Navegação' },
      { title: 'Finanças', detail: 'Contas, lançamentos, cartões e investimentos', path: '/financas', group: 'Navegação' },
      { title: 'Treinos', detail: 'Fichas, exercícios e evolução', path: '/treinos', group: 'Navegação' },
      { title: 'Agenda', detail: 'Compromissos e calendário', path: '/agenda', group: 'Navegação' },
      { title: 'Revisão financeira', detail: 'Categorias e pendências', path: '/financas?view=review', group: 'Navegação' },
    ];
    tasks.forEach(task => all.push({ title: task.title, detail: task.done ? 'Tarefa concluída' : 'Tarefa em aberto', path: '/#today-tasks', group: 'Tarefas' }));
    agenda.events.forEach(event => all.push({ title: event.title, detail: `Agenda · ${new Date(event.starts_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`, path: `/agenda?date=${event.starts_at.slice(0, 10)}`, group: 'Agenda' }));
    googleEvents.forEach(event => { const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(event.start)); all.push({ title: event.title, detail: `Google Agenda · ${new Date(event.start).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: event.allDay ? undefined : 'short' })}`, path: `/agenda?date=${date}`, group: 'Agenda' }); });
    plan?.days.forEach(day => {
      all.push({ title: day.title, detail: `Ficha · ${day.exercises.length} exercícios`, path: '/treinos?tab=plan', group: 'Treinos' });
      day.exercises.forEach(exercise => all.push({ title: exercise.name, detail: `Exercício · ${day.title}`, path: '/treinos?tab=plan', group: 'Treinos' }));
    });
    plan?.sessions?.forEach(session => {
      const date = new Date(session.startedAt).toLocaleDateString('pt-BR');
      if (session.finishedAt || session.sets.length) {
        all.push({ title: session.title, detail: `Treino registrado · ${date} · ${session.sets.length} séries`, path: '/treinos?tab=progress', group: 'Treinos' });
        session.exercises.forEach(exercise => all.push({ title: exercise.name, detail: `Exercício em ${session.title} · ${date}`, path: '/treinos?tab=progress', group: 'Treinos' }));
      }
    });
    finance?.accounts.forEach(account => all.push({ title: account.name, detail: `Conta · ${account.currency}`, path: '/financas', group: 'Finanças' }));
    finance?.movements.forEach(item => all.push({ title: item.title, detail: `${item.type === 'despesa' ? 'Despesa' : 'Receita'} · ${item.category} · ${item.date}`, path: `/financas?view=entries&q=${encodeURIComponent(item.title)}&month=${item.date.slice(0,7)}`, group: 'Finanças' }));
    finance?.cards.forEach(card => all.push({ title: card.name, detail: `Cartão · ${card.bank}`, path: `/financas?view=cards&card=${encodeURIComponent(card.id)}`, group: 'Cartões' }));
    const needle = normalize(query.trim());
    if (!needle) return all.slice(0, 8);
    return all.filter(item => normalize(`${item.title} ${item.detail} ${item.group}`).includes(needle)).slice(0, 30);
  }, [agenda.events, finance, googleEvents, plan, query, tasks]);

  if (!open) return null;
  const iconFor = (group: string) => group === 'Treinos' ? <Dumbbell size={17}/> : group === 'Agenda' ? <CalendarDays size={17}/> : group === 'Finanças' ? <Wallet size={17}/> : group === 'Cartões' ? <CreditCard size={17}/> : <Search size={17}/>;
  return <div className="global-search-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="global-search" role="dialog" aria-modal="true" aria-labelledby="global-search-title">
      <h2 id="global-search-title" className="visually-hidden">Buscar no TUUDO</h2>
      <div className="global-search-input"><Search size={20}/><input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar tarefas, compromissos, contas, exercícios…" aria-label="Buscar em todo o TUUDO"/><kbd>Esc</kbd><button type="button" aria-label="Fechar busca" onClick={onClose}><X size={19}/></button></div>
      <div className="global-search-results" aria-live="polite">{results.length ? results.map((result, index) => <button type="button" key={`${result.group}-${result.title}-${index}`} onClick={() => { navigate(result.path); onClose(); }}><span>{iconFor(result.group)}</span><span><b>{result.title}</b><small>{result.detail}</small></span><em>{result.group}</em></button>) : <p>Nenhum resultado para “{query}”.</p>}</div>
      <footer>Busca sem distinção entre maiúsculas e acentos <span>Ctrl K</span></footer>
    </section>
  </div>;
}
