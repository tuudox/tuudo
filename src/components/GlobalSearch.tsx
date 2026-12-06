import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, CreditCard, Droplets, Dumbbell, Plus, Search, Wallet, X } from 'lucide-react';
import { useAuth } from '../features/auth/auth-state';
import type { Task } from '../features/tasks/useTasks';
import { useAgendaEvents } from '../features/calendar/useAgendaEvents';
import type { CalendarEvent } from '../features/calendar/google-calendar';
import { useTrainingPlan } from '../features/workouts/use-training-plan';
import { startWorkout } from '../features/workouts/workout-session';
import { nextRecoveryReadyWorkout } from '../features/workouts/workout-recovery';
import { validateFinanceSnapshot } from '../features/data/backup';
import type { FinanceData } from '../features/finance/finance-data';
import { supabase } from '../lib/supabase';
import {readDemoWater,todayDemoWaterTotal,writeDemoWater} from '../features/water/demo-water';

type Result = { title: string; detail: string; path: string; group: string; action?: 'water250'|'water500'|'expense'|'workout'|'resume' };
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');

export function GlobalSearch({ open, onClose, tasks, googleEvents = [] }: { open: boolean; onClose: () => void; tasks: Task[]; googleEvents?: CalendarEvent[] }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const userId = auth.session?.user.id;
  const agenda = useAgendaEvents(userId);
  const { plan, persist } = useTrainingPlan(userId);
  const [finance, setFinance] = useState<FinanceData | null>(null);
  const [query, setQuery] = useState('');
  const [activeSelection, setActiveSelection] = useState({ query: '', index: 0 });
  const [feedback, setFeedback] = useState('');
  const [savingWater, setSavingWater] = useState(false);
  const savingWaterRef = useRef(false);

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
      { title: 'Registrar 250 ml de água', detail: 'Ação rápida · Consumo de água', path: '/agua', group: 'Ações rápidas', action: 'water250' },
      { title: 'Registrar 500 ml de água', detail: 'Ação rápida · Consumo de água', path: '/agua', group: 'Ações rápidas', action: 'water500' },
      { title: 'Adicionar despesa', detail: 'Ação rápida · Abrir lançamento', path: '/financas?view=quick', group: 'Ações rápidas', action: 'expense' },
    ];
    if (plan?.sessions?.some(session => !session.finishedAt)) all.unshift({ title: 'Retomar treino em andamento', detail: 'Ação rápida · Continuar treino', path: '/treinos?view=legacy', group: 'Ações rápidas', action: 'resume' });
    else if (plan?.days.length) all.unshift({ title: 'Iniciar próxima ficha', detail: `Ação rápida · ${nextRecoveryReadyWorkout(plan.days, plan.sessions || [])?.day.title || 'Treinos'}`, path: '/treinos?view=legacy', group: 'Ações rápidas', action: 'workout' });
    all.push(
      { title: 'Hoje', detail: 'Resumo, tarefas e agenda', path: '/', group: 'Navegação' },
      { title: 'Finanças', detail: 'Contas, lançamentos, cartões e investimentos', path: '/financas', group: 'Navegação' },
      { title: 'Treinos', detail: 'Fichas, exercícios e evolução', path: '/treinos', group: 'Navegação' },
      { title: 'Agenda', detail: 'Compromissos e calendário', path: '/agenda', group: 'Navegação' },
      { title: 'Revisão financeira', detail: 'Categorias e pendências', path: '/financas?view=review', group: 'Navegação' },
      { title: 'Inglês', detail: 'Lições e revisão', path: '/ingles', group: 'Aprender e acompanhar' },
      { title: 'Podcast Investimentos em Foco', detail: 'Episódios e transcrições', path: '/podcast', group: 'Aprender e acompanhar' },
      { title: 'Metas de treino', detail: 'Objetivos e evolução', path: '/metas', group: 'Aprender e acompanhar' },
      { title: 'Escalas', detail: 'Escala pessoal e folgas', path: '/escalas', group: 'Trabalho offshore' },
      { title: 'Embarques', detail: 'Ciclos, cursos e horas extras', path: '/embarques', group: 'Trabalho offshore' },
      { title: 'Água', detail: 'Registrar consumo de água', path: '/agua', group: 'Aprender e acompanhar' },
      { title: 'Meta e lembretes de água', detail: 'Configuração do hábito', path: '/mais/agua', group: 'Aprender e acompanhar' },
      { title: 'Dados e backup', detail: 'Exportar e restaurar seus dados', path: '/dados', group: 'Conta e finanças' },
      { title: 'Telegram', detail: 'Conexão e comandos', path: '/telegram', group: 'Conta e finanças' },
      { title: 'Notificações', detail: 'Permissões e lembretes', path: '/notificacoes', group: 'Conta e finanças' },
      { title: 'Assistente', detail: 'Organizar ideias e próximos passos', path: '/assistente', group: 'Aprender e acompanhar' },
    );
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
    if (!needle) {
      const groups = new Map<string, Result[]>();
      all.forEach(item => groups.set(item.group, [...(groups.get(item.group) || []), item]));
      return [...groups.values()].flatMap(items => items.slice(0, 10));
    }
    return all.filter(item => normalize(`${item.title} ${item.detail} ${item.group}`).includes(needle)).slice(0, 30);
  }, [agenda.events, finance, googleEvents, plan, query, tasks]);

  const activeIndex = activeSelection.query === query ? activeSelection.index : 0;
  const setActiveIndex = (index: number) => setActiveSelection({ query, index });

  if (!open) return null;
  const handleSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && results.length) { event.preventDefault(); setActiveIndex((activeIndex + 1) % results.length); }
    else if (event.key === 'ArrowUp' && results.length) { event.preventDefault(); setActiveIndex((activeIndex - 1 + results.length) % results.length); }
    else if (event.key === 'Enter' && results[activeIndex]) { event.preventDefault(); void selectResult(results[activeIndex]); }
  };
  const iconFor = (group: string) => group === 'Ações rápidas' ? <Plus size={17}/> : group === 'Treinos' ? <Dumbbell size={17}/> : group === 'Agenda' ? <CalendarDays size={17}/> : group === 'Finanças' ? <Wallet size={17}/> : group === 'Cartões' ? <CreditCard size={17}/> : <Search size={17}/>;
  async function selectResult(result: Result) {
    if (!result.action) { navigate(result.path); onClose(); return; }
    if (result.action === 'expense') { navigate(result.path); window.dispatchEvent(new Event('tuudo:open-quick-entry')); onClose(); return; }
    if (result.action === 'resume') { navigate(result.path); onClose(); return; }
    if (result.action === 'workout') {
      const recommendation = plan && nextRecoveryReadyWorkout(plan.days, plan.sessions || []);
      if (!plan || !recommendation) { navigate('/treinos?tab=plan'); onClose(); return; }
      try { await persist(startWorkout(plan, recommendation.day.weekday)); navigate(result.path); onClose(); }
      catch (reason) { setFeedback(reason instanceof Error ? reason.message : 'Não foi possível iniciar a ficha.'); }
      return;
    }
    const amount = result.action === 'water250' ? 250 : 500;
    if (!userId) { const demo=readDemoWater();const next={...demo,intakes:[{id:crypto.randomUUID(),amount_ml:amount,consumed_at:new Date().toISOString()},...demo.intakes]};const saved=writeDemoWater(next);window.dispatchEvent(new CustomEvent('tuudo:water-registered',{detail:{amount,total:todayDemoWaterTotal(next.intakes),target:demo.preferences.target_ml}}));setFeedback(saved?`${amount} ml registrados na demonstração.`:'Entre na água para continuar; o navegador não permitiu guardar a demonstração.');onClose();return; }
    if (!supabase) { setFeedback('A conexão com sua conta não está disponível.'); return; }
    if (savingWaterRef.current) return;
    savingWaterRef.current = true;
    setSavingWater(true);
    try {
      const { error } = await supabase.from('water_intakes').insert({ user_id: userId, amount_ml: amount });
      if (error) setFeedback('Não consegui registrar a água. Tente novamente.');
      else { window.dispatchEvent(new CustomEvent('tuudo:water-registered', { detail: { amount } })); setFeedback(`${amount} ml registrados.`); }
    } catch { setFeedback('Não consegui registrar a água. Tente novamente.'); }
    finally { savingWaterRef.current = false; setSavingWater(false); }
  }
  return <div className="global-search-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="global-search" role="dialog" aria-modal="true" aria-labelledby="global-search-title">
      <h2 id="global-search-title" className="visually-hidden">Buscar no TUUDO</h2>
      <div className="global-search-input"><Search size={20}/><input autoFocus role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="global-search-results" aria-activedescendant={results[activeIndex] ? `global-search-option-${activeIndex}` : undefined} onKeyDown={handleSearchKeyDown} value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar tarefas, compromissos, contas, exercícios…" aria-label="Buscar em todo o TUUDO"/><kbd>Esc</kbd><button type="button" aria-label="Fechar busca" onClick={onClose}><X size={19}/></button></div>
      {feedback && <p className="global-search-feedback" role="status">{feedback}</p>}
      <div className="global-search-results" id="global-search-results" role="listbox" aria-label="Resultados da busca" aria-live="polite">{results.length ? results.map((result, index) => <button id={`global-search-option-${index}`} role="option" aria-selected={index === activeIndex} type="button" key={`${result.group}-${result.title}-${index}`} disabled={savingWater && Boolean(result.action)} onMouseEnter={() => setActiveIndex(index)} onClick={() => void selectResult(result)}><span>{result.group === 'Ações rápidas' && result.title.includes('água') ? <Droplets size={17}/> : iconFor(result.group)}</span><span><b>{result.title}</b><small>{result.detail}</small></span><em>{result.group}</em></button>) : <p>Nenhum resultado para "{query}".</p>}</div>
      <footer>Busca sem distinção entre maiúsculas e acentos <span>Ctrl K</span></footer>
    </section>
  </div>;
}
