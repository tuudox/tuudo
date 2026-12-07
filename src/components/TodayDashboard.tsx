import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, CalendarDays, Check, ChevronRight, Droplets, Dumbbell, Plus, SlidersHorizontal, Sparkles, Wallet } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { DayOverview, type WeekShiftMarker } from './DayOverview';
import { CalendarPanel } from '../features/calendar/CalendarPanel';
import type { GoogleCalendarState } from '../features/calendar/useGoogleCalendar';
import { useAgendaEvents } from '../features/calendar/useAgendaEvents';
import { generateShifts, isShiftPlannerData, type ShiftPlannerData } from '../features/calendar/shift-schedule';
import { useAuth } from '../features/auth/auth-state';
import { useTrainingPlan } from '../features/workouts/use-training-plan';
import { completedWorkoutSessions, workoutGamification } from '../features/workouts/workout-gamification';
import { focusLabel } from '../features/workouts/workout-plan';
const EnglishTodayCard=lazy(()=>import('../features/english/EnglishTodayCard').then(module=>({default:module.EnglishTodayCard})));
import { nextRecoveryReadyWorkout } from '../features/workouts/workout-recovery';
import { money, type FinanceData } from '../features/finance/finance-data';
import { dailyExpenses, type DailyExpense } from '../features/finance/reports-data';
import { buildDueAlerts } from '../features/finance/due-alerts';
import { validateFinanceSnapshot } from '../features/data/backup';
import { supabase } from '../lib/supabase';
import { capitalizePtBr } from '../lib/pt-br-format';
import {readDemoWater,todayDemoWaterTotal,writeDemoWater} from '../features/water/demo-water';
import { areValuesHidden } from '../preferences/ui-preferences';
import { readTodaySections, saveTodaySections, todaySections, type TodaySectionId, type TodaySections } from '../preferences/today-dashboard';
import type { Task } from '../features/tasks/useTasks';

type Props = {
  tasks: Task[]; loading: boolean; error: string; taskList: ReactNode;
  calendar: GoogleCalendarState; demo: boolean;
  onCapture: () => void; onEnter: () => void;
};
type WaterSummary = { target: number; total: number; loading: boolean };
const EMPTY_WATER: WaterSummary = { target: 2000, total: 0, loading: false };
const EMPTY_WATER_LOADING: WaterSummary = { ...EMPTY_WATER, loading: true };
const readDemoShiftPlanner=():ShiftPlannerData|null=>{try{const value=JSON.parse(localStorage.getItem('tuudo.demo.shift-planner.v1')||'null');return isShiftPlannerData(value)?value:null;}catch{return null;}};

export function TodayDashboard({ tasks, loading, error, taskList, calendar, demo, onCapture, onEnter }: Props) {
  const completed = tasks.filter(task => task.done).length;
  const available = !loading && !error;
  const auth = useAuth();
  const userId = auth.session?.user.id;
  const shiftOwner=userId||'demo';
  const [demoShiftData]=useState<ShiftPlannerData|null>(readDemoShiftPlanner);
  const [shiftRecord,setShiftRecord]=useState<{owner:string;data:ShiftPlannerData|null}>(()=>({owner:shiftOwner,data:userId?null:demoShiftData}));
  const shiftData=userId?(shiftRecord.owner===shiftOwner?shiftRecord.data:null):demoShiftData;
  useEffect(()=>{
    let active=true;
    if(!userId||!supabase)return;
    void Promise.resolve(supabase.from('shift_planner_state').select('state').eq('user_id',userId).maybeSingle()).then(({data,error})=>{
      if(active&&!error)setShiftRecord({owner:userId,data:isShiftPlannerData(data?.state)?data.state:null});
    }).catch(()=>{});
    return()=>{active=false;};
  },[userId]);
  const weekShifts=useMemo<WeekShiftMarker[]>(()=>{
    if(!shiftData)return[];
    const start=new Date(`${calendar.date}T12:00:00Z`),offset=(start.getUTCDay()+6)%7;
    start.setUTCDate(start.getUTCDate()-offset);
    const end=new Date(start);end.setUTCDate(end.getUTCDate()+6);
    const from=start.toISOString().slice(0,10),to=end.toISOString().slice(0,10);
    return generateShifts(shiftData,from,to).filter(item=>item.showOnCalendar!==false).map(item=>{
      const type=shiftData.types.find(entry=>entry.id===item.typeId);
      return{date:item.date,label:item.calendarLabel?.trim()||type?.name||'Escala',color:type?.color||'#67BDEB'};
    });
  },[calendar.date,shiftData]);
  const [waterRecord, setWaterRecord] = useState<{ userId?: string; value: WaterSummary }>({ userId, value: EMPTY_WATER_LOADING });
  const water = waterRecord.userId === userId
    ? waterRecord.value
    : userId ? EMPTY_WATER_LOADING : EMPTY_WATER;
  const setWater = useCallback((update: WaterSummary | ((current: WaterSummary) => WaterSummary)) => setWaterRecord(current => ({ userId, value: typeof update === 'function' ? update(current.userId === userId ? current.value : EMPTY_WATER) : update })), [userId]);
  const [savingWater, setSavingWater] = useState(false);
  const savingWaterRef = useRef(false);
  const [visibleSections, setVisibleSections] = useState<TodaySections>(readTodaySections);
  const [waterNotice, setWaterNotice] = useState('');
  useEffect(() => {
    const refresh = () => setVisibleSections(readTodaySections());
    window.addEventListener('tuudo:today-sections', refresh);
    window.addEventListener('storage', refresh);
    return () => { window.removeEventListener('tuudo:today-sections', refresh); window.removeEventListener('storage', refresh); };
  }, []);
  useEffect(() => {
    const onWaterRegistered = (event: Event) => {
      const amount = (event as CustomEvent<{ amount?: number }>).detail?.amount;
      if (!Number.isInteger(amount) || !amount || amount < 50 || amount > 2000) return;
      setWater(current => ({ ...current, total: current.total + amount }));
      setWaterNotice(`${amount} ml registrados.`);
    };
    window.addEventListener('tuudo:water-registered', onWaterRegistered);
    return () => window.removeEventListener('tuudo:water-registered', onWaterRegistered);
  }, [setWater]);
  function toggleSection(id: TodaySectionId) {
    const next = { ...visibleSections, [id]: !visibleSections[id] };
    setVisibleSections(next);
    saveTodaySections(next);
  }
  useEffect(() => {
    let active = true;
    if (!userId) { const demoWater=readDemoWater();queueMicrotask(()=>{if(active)setWater({target:demoWater.preferences.target_ml,total:todayDemoWaterTotal(demoWater.intakes),loading:false});});return()=>{active=false;}; }
    if (!supabase) { queueMicrotask(() => { if (active) { setWater({ ...EMPTY_WATER, loading: false }); setWaterNotice('Não foi possível carregar seu progresso de água.'); } }); return () => { active = false; }; }
    const controller = new AbortController();
    const timeout = window.setTimeout(() => { controller.abort(); if (active) { setWater(current => ({ ...current, loading: false })); setWaterNotice('A conexão demorou para carregar a água. Abra os registros para tentar novamente.'); } }, 8000);
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const nextDate = new Date(`${date}T12:00:00Z`); nextDate.setUTCDate(nextDate.getUTCDate() + 1);
    const endDate = nextDate.toISOString().slice(0, 10);
    const start = new Date(`${date}T00:00:00-03:00`).toISOString();
    const end = new Date(`${endDate}T00:00:00-03:00`).toISOString();
    void Promise.all([
      supabase.from('water_preferences').select('target_ml').eq('user_id', userId).abortSignal(controller.signal).maybeSingle(),
      supabase.from('water_intakes').select('amount_ml').eq('user_id', userId).gte('consumed_at', start).lt('consumed_at', end).abortSignal(controller.signal),
    ]).then(([preference, intakes]) => {
      if (active) {
        window.clearTimeout(timeout);
        if (preference.error || intakes.error) { setWater({ ...EMPTY_WATER, loading: false }); setWaterNotice('Não foi possível carregar seu progresso de água. Abra os registros para tentar novamente.'); return; }
        const total = (intakes.data || []).reduce((sum, item) => sum + item.amount_ml, 0);
        setWater({ target: preference.data?.target_ml || 2000, total, loading: false });
      }
    }).catch(() => { if (active) { setWater(current => ({ ...current, loading: false })); setWaterNotice('Não foi possível carregar seu progresso de água. Abra os registros para tentar novamente.'); } });
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); };
  }, [setWater, userId]);
  async function addWater(amount: number) {
    const userId = auth.session?.user.id;
    if (!userId) { const demoWater=readDemoWater();const intake={id:crypto.randomUUID(),amount_ml:amount,consumed_at:new Date().toISOString()};const next={...demoWater,intakes:[intake,...demoWater.intakes]};const saved=writeDemoWater(next);setWater({target:demoWater.preferences.target_ml,total:todayDemoWaterTotal(next.intakes),loading:false});setWaterNotice(saved?`${amount} ml registrados nesta demonstração.`:'A água foi registrada, mas o navegador não permitiu manter a demonstração salva.');return; }
    if (!supabase || savingWaterRef.current) return;
    savingWaterRef.current = true;
    setSavingWater(true);
    setWaterNotice('');
    try {
      const { error: saveError } = await supabase.from('water_intakes').insert({ user_id: userId, amount_ml: amount });
      if (saveError) setWaterNotice('Não foi possível registrar. Tente novamente.');
      else { setWater(current => ({ ...current, total: current.total + amount })); setWaterNotice(`${amount} ml registrados.`); }
    } catch { setWaterNotice('Não foi possível registrar. Tente novamente.'); }
    finally { savingWaterRef.current = false; setSavingWater(false); }
  }
  const [financeRecord, setFinanceRecord] = useState<{ userId?: string; data: FinanceData | null; balance: number | null; loading: boolean }>({ userId, data: null, balance: null, loading: Boolean(userId) });
  const currentFinanceRecord = financeRecord.userId === userId ? financeRecord : { userId, data: null, balance: null, loading: Boolean(userId) };
  const financeData = currentFinanceRecord.data;
  const financeBalance = currentFinanceRecord.balance;
  const financeBalanceLoading = currentFinanceRecord.loading;
  useEffect(() => {
    const client = supabase;
    if (!userId || !client) return;
    let active = true;
    void Promise.resolve(client.from('finance_snapshots').select('state').eq('user_id', userId).maybeSingle())
      .then(async ({ data, error }) => {
        if (!active) return;
        if (error || !data?.state) {
          setFinanceRecord({ userId, data: null, balance: null, loading: false });
          return;
        }
        try {
          const snapshot = validateFinanceSnapshot(data.state);
          if (!active) return;
          setFinanceRecord({ userId, data: snapshot, balance: snapshot.accounts.reduce((sum, account) => sum + (account.currency === 'BRL' ? account.balance : 0), 0), loading: false });
        } catch {
          if (active) setFinanceRecord({ userId, data: null, balance: null, loading: false });
        }
      })
      .catch(() => { if (active) setFinanceRecord({ userId, data: null, balance: null, loading: false }); });
    return () => { active = false; };
  }, [userId]);
  const agenda = useAgendaEvents(auth.session?.user.id);
  const { plan } = useTrainingPlan(auth.session?.user.id);
  const now = new Date(calendar.now);
  const sessions = plan?.sessions || [];
  const activeSession = sessions.find(session => !session.finishedAt);
  const recoveryRecommendation = plan ? nextRecoveryReadyWorkout(plan.days, sessions, now) : undefined;
  const nextWorkout = recoveryRecommendation?.day;
  const todayParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const todayKey = `${todayParts.find(part => part.type === 'year')?.value}-${todayParts.find(part => part.type === 'month')?.value}-${todayParts.find(part => part.type === 'day')?.value}`;
  const lastSevenDates = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${todayKey}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() - (6 - index));
    return date.toISOString().slice(0, 10);
  }), [todayKey]);
  const lastSevenExpenses = useMemo(() => {
    const byDate = new Map<string, DailyExpense>();
    if (financeData) {
      for (const month of new Set(lastSevenDates.map(date => date.slice(0, 7)))) {
        for (const day of dailyExpenses(financeData, month, 'BRL')) byDate.set(day.date, day);
      }
    }
    return lastSevenDates.map(date => byDate.get(date) || { date, cents: 0, entries: [] });
  }, [financeData, lastSevenDates]);
  const [selectedExpenseDate, setSelectedExpenseDate] = useState('');
  const selectedExpenseDay = lastSevenExpenses.find(day => day.date === selectedExpenseDate);
  const upcomingBills = useMemo(() => {
    if (!financeData) return [];
    const everydayIds = new Set(financeData.accounts.filter(account => account.currency === 'BRL' && !/nomad|rico/i.test(account.name)).map(account => account.id));
    return buildDueAlerts(financeData, todayKey, 'BRL', everydayIds, 7).slice(0, 3);
  }, [financeData, todayKey]);
  const financeReviewMonth = todayKey.slice(0, 7);
  const financeReviewCount = financeData ? financeData.movements.filter(item => item.date.startsWith(financeReviewMonth) && /^(outros?|sem categoria|sem classifica[cç][aã]o)$/i.test(item.category.trim())).length + financeData.charges.filter(item => item.month === financeReviewMonth && /^(outros?|sem categoria|sem classifica[cç][aã]o)$/i.test(item.category.trim())).length : 0;
  const weeklySpendTotal = lastSevenExpenses.reduce((sum, day) => sum + day.cents, 0);
  const maxDailySpend = Math.max(0, ...lastSevenExpenses.map(day => day.cents));
  const weekdayShort = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const abbreviateMoney = (cents: number) => areValuesHidden() ? '•••' : new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(Math.abs(cents) / 100);
  const cardioToday = (plan?.cardio || []).filter(entry => entry.date === todayKey);
  const cardioTodayMinutes = cardioToday.reduce((total, entry) => total + entry.minutes, 0);
  const cardioTodayModes = [...new Set(cardioToday.map(entry => entry.mode))].join(' · ');
  const doneThisWeek = plan ? workoutGamification(sessions, plan.cardio || [], plan.profile.frequency, now) : null;
  const completedToday = completedWorkoutSessions(sessions).some(session => {
    const date = new Date(session.startedAt);
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
  });
  return <div className="today-screen">
    {visibleSections.english&&<Suspense fallback={null}><EnglishTodayCard userId={userId}/></Suspense>}
    <div className="today-week-water-row">
      <DayOverview demo={demo} calendar={calendar} shifts={weekShifts} agendaEvents={agenda.events} />
      {visibleSections.water && <section className="today-water-link panel" aria-label="Consumo de água"><span><Droplets size={22}/></span><div className="today-water-content"><b>Água hoje</b><small>{water.loading ? 'Carregando seu progresso…' : `${water.total.toLocaleString('pt-BR')} de ${water.target.toLocaleString('pt-BR')} ml · ${Math.min(100, Math.round(water.total / Math.max(1, water.target) * 100))}% da meta`}</small>{!water.loading && <progress max={water.target} value={Math.min(water.target, water.total)} aria-label={`${water.total} de ${water.target} ml`}/>}<div className="today-water-actions"><button type="button" onClick={() => void addWater(250)} disabled={water.loading || savingWater}>+250 ml</button><button type="button" onClick={() => void addWater(500)} disabled={water.loading || savingWater}>+500 ml</button><NavLink to="/agua">Ver registros</NavLink></div>{waterNotice && <small role="status">{waterNotice}</small>}</div><NavLink className="today-water-settings" to="/mais/agua" aria-label="Abrir configurações do consumo de água"><ArrowUpRight size={18}/></NavLink></section>}
    </div>
    <details className="today-customize"><summary><SlidersHorizontal size={16}/> Personalizar o que aparece em Hoje</summary><div role="group" aria-label="Blocos visíveis em Hoje">{todaySections.map(section => <label key={section.id}><input type="checkbox" checked={visibleSections[section.id]} onChange={() => toggleSection(section.id)}/><span>{section.label}</span></label>)}</div></details>
    <div className="today-grid">
      {visibleSections.finance && <section className="panel today-finance" aria-labelledby="today-money-title">
        <div className="panel-heading"><h2 id="today-money-title">Seu dinheiro</h2><NavLink to="/financas">Ver finanças <ArrowUpRight size={16} /></NavLink></div>
        <div className="today-balance-body"><span className="today-tile-icon"><Wallet size={24} /></span><p>Saldo cadastrado em reais</p>{financeBalanceLoading ? <p className="amount-unavailable" role="status">Consultando suas finanças…</p> : financeBalance === null ? <div className="today-empty-balance"><h3>Suas contas, em um lugar.</h3><p>Nenhum saldo registrado em Finanças.</p></div> : <strong className="amount">{money(financeBalance)}</strong>}</div>
        <details className="today-balance-note"><summary>Sobre este saldo</summary><p>Soma dos saldos cadastrados nas contas em reais. Consulte Finanças para distinguir contas do dia a dia e caixa de investimentos. Pode diferir do saldo atualizado pela instituição.</p></details>
        <section className="today-weekly-spending" aria-labelledby="today-spending-title">
          <div className="today-weekly-spending-heading"><div><h3 id="today-spending-title">Gastos · últimos 7 dias</h3><small>Total {money(weeklySpendTotal)}</small></div><NavLink to="/financas?view=reports">Mapa completo <ChevronRight size={15}/></NavLink></div>
          {financeBalanceLoading ? <p className="today-weekly-spending-empty">Carregando seus gastos…</p> : !financeData ? <p className="today-weekly-spending-empty">Cadastre lançamentos em Finanças para acompanhar seus gastos.</p> : <>
            <div className="today-weekly-spending-days" role="group" aria-label="Gastos dos últimos sete dias">
              {lastSevenExpenses.map(day => {
                const amount = Math.max(0, day.cents);
                const level = amount === 0 || maxDailySpend === 0 ? 0 : Math.max(1, Math.ceil(amount / maxDailySpend * 4));
                const dayNumber = Number(day.date.slice(8));
                const weekDay = weekdayShort[new Date(`${day.date}T12:00:00Z`).getUTCDay()];
                const label = `${weekDay}, ${dayNumber}: ${money(day.cents)} em despesas${day.entries.length ? `, ${day.entries.length} ${day.entries.length===1?'lançamento':'lançamentos'}` : ', sem lançamentos'}`;
                return <button type="button" key={day.date} className={`today-spending-day level-${level}${selectedExpenseDate === day.date ? ' is-selected' : ''}`} aria-label={label} aria-pressed={selectedExpenseDate === day.date} title={label} onClick={() => setSelectedExpenseDate(day.date)}><span>{weekDay}</span><b>{dayNumber}</b><small>{day.cents ? `${day.cents < 0 ? '−' : ''}${abbreviateMoney(day.cents)}` : '—'}</small></button>;
              })}
            </div>
            {selectedExpenseDay && <div className="today-spending-detail" aria-live="polite"><strong>{capitalizePtBr(new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(`${selectedExpenseDay.date}T12:00:00Z`)))} · {money(selectedExpenseDay.cents)}</strong>{selectedExpenseDay.entries.length ? <ul>{selectedExpenseDay.entries.map(entry => <li key={entry.id}><span>{entry.title}<small>{entry.category} · {entry.source}</small></span><b>{entry.cents < 0 ? '− ' : ''}{money(Math.abs(entry.cents))}</b></li>)}</ul> : <p>Nenhum gasto registrado neste dia.</p>}</div>}
          </>}
        </section>
      </section>}
      {visibleSections.tasks && <section className="panel today-tasks" id="today-tasks" tabIndex={-1} aria-labelledby="today-tasks-title">
        <div className="panel-heading"><h2 id="today-tasks-title">Foco de hoje</h2><span className="today-count" aria-label={`${completed} de ${tasks.length} tarefas concluídas`}>{available ? `${completed}/${tasks.length}` : '—'}</span></div>{taskList}
        <button className="today-add-task" onClick={onCapture} disabled={loading || Boolean(error)}><Plus size={16} /> Adicionar tarefa</button>
      </section>}
      {visibleSections.agenda && <CalendarPanel calendar={calendar} demo={demo} agendaEvents={agenda.events} agendaLoading={agenda.loading} onEnter={onEnter} />}
      {visibleSections.bills && <section className="panel today-upcoming-bills" aria-labelledby="today-upcoming-bills-title"><div className="panel-heading"><div><h2 id="today-upcoming-bills-title">Contas nos próximos 7 dias</h2><p>Vencimentos e faturas pendentes para você se organizar.</p></div><NavLink to="/financas">Abrir Finanças <ArrowUpRight size={16}/></NavLink></div>{financeBalanceLoading ? <p role="status">Consultando contas e faturas…</p> : upcomingBills.length ? <ul>{upcomingBills.map(item => <li key={item.id}><span><b>{item.title}</b><small>{item.detail} · {item.daysUntilDue < 0 ? `vencida há ${Math.abs(item.daysUntilDue)}d` : item.daysUntilDue === 0 ? 'vence hoje' : `vence em ${item.daysUntilDue}d`}</small></span><strong>{money(item.cents, item.currency)}</strong></li>)}</ul> : <p>{financeData ? 'Nenhuma conta ou fatura pendente nos próximos 7 dias.' : 'Cadastre suas contas em Finanças para ver os próximos vencimentos.'}</p>}</section>}
      {visibleSections.review && financeReviewCount > 0 && <NavLink className="today-review-link" to="/financas?view=review"><span><Wallet size={19}/><span><b>Conferir {financeReviewCount} {financeReviewCount===1?'lançamento':'lançamentos'}</b><small>Há itens em “Outros” ou sem categoria.</small></span></span><ArrowUpRight size={18}/></NavLink>}
      {visibleSections.movement && <section className="panel today-movement" aria-labelledby="today-movement-title">
        <div className="panel-heading"><h2 id="today-movement-title">Seu movimento</h2><Dumbbell size={21} /></div>
        <div className="today-movement-content">
          <div className="today-movement-plan">
            <span className="today-tile-icon"><Dumbbell size={23} /></span>
            <div>
              <span className="today-movement-status">{activeSession ? 'Treino em andamento' : nextWorkout ? 'Próximo treino recomendado' : completedToday ? 'Treino concluído hoje' : cardioTodayMinutes ? 'Cardio registrado hoje' : 'Movimento da semana'}</span>
              <h3>{activeSession?.title || nextWorkout?.title || (completedToday ? 'Bom trabalho. Treino concluído!' : cardioTodayMinutes ? `${cardioTodayMinutes} min de cardio` : plan ? 'Hoje também pode ser dia de descanso.' : 'Comece no seu ritmo.')}</h3>
              <p>{activeSession ? 'Você pode continuar de onde parou.' : nextWorkout ? `${nextWorkout.exercises.length} exercícios · ${nextWorkout.focus.map(focusLabel).join(' · ')}${completedToday ? ' · Você já concluiu um treino hoje; esta é a próxima recomendação.' : ''}${recoveryRecommendation?.deferredBy?.length ? ` · Mais descanso recomendado: ${recoveryRecommendation.deferredBy.map(item => `${focusLabel(item.focus)} (${item.remainingHours}h)`).join(' · ')}.` : ''}` : completedToday ? 'Você concluiu uma atividade e avançou na sua meta semanal.' : cardioTodayMinutes ? cardioTodayModes : plan ? 'Confira seu progresso e escolha quando voltar a treinar.' : 'Crie sua ficha ou registre um cardio na área de Treinos.'}</p>
              {!activeSession && nextWorkout && <small className="today-recovery-reason">{recoveryRecommendation?.mostRecoveredNow?.lastPerformedAt ? `Indicada porque foi a ficha recuperada há mais tempo sem treino. Última vez: ${new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(recoveryRecommendation.mostRecoveredNow.lastPerformedAt))}.` : 'Indicada porque ainda não há treino concluído desta ficha.'}</small>}
            </div>
          </div>
          {doneThisWeek && <div className="today-movement-progress">
            <div className="today-movement-progress-label"><strong>{doneThisWeek.weeklyWorkouts} de {doneThisWeek.weeklyTarget} treinos nesta semana</strong><span>Nível {doneThisWeek.level} · {doneThisWeek.xp} XP{doneThisWeek.weeklyCardioMinutes ? ` · ${doneThisWeek.weeklyCardioMinutes.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} min de cardio` : ''}</span></div>
            <progress max={doneThisWeek.weeklyTarget} value={Math.min(doneThisWeek.weeklyWorkouts, doneThisWeek.weeklyTarget)} aria-label={`${Math.min(doneThisWeek.weeklyWorkouts, doneThisWeek.weeklyTarget)} de ${doneThisWeek.weeklyTarget} treinos nesta semana`} />
            <p>{doneThisWeek.weeklyWorkouts >= doneThisWeek.weeklyTarget ? 'Meta semanal alcançada. Continue no seu ritmo!' : `Falta${doneThisWeek.weeklyTarget - doneThisWeek.weeklyWorkouts === 1 ? '' : 'm'} ${doneThisWeek.weeklyTarget - doneThisWeek.weeklyWorkouts} treino${doneThisWeek.weeklyTarget - doneThisWeek.weeklyWorkouts === 1 ? '' : 's'} para alcançar sua meta.`}</p>
          </div>}
        </div>
        <NavLink to="/treinos" className="today-movement-link">{activeSession ? 'Retomar treino' : nextWorkout ? 'Ver próximo treino' : 'Abrir Treinos'} <ChevronRight size={18} /></NavLink>
      </section>}
    </div>
    {visibleSections.assistant && <NavLink className="today-assistant" to="/assistente"><span className="today-tile-icon"><Sparkles size={20} /></span><span>Um próximo passo, de cada vez.</span><b>Organizar minhas ideias</b><ArrowUpRight size={18} /></NavLink>}
    <div className="today-data-note"><Check size={14}/><span>{demo ? 'Demonstração · tarefas de exemplo neste dispositivo' : 'Seu espaço pessoal · dados da sua conta'}</span><CalendarDays size={14}/><span>{calendar.connected ? 'Google Agenda conectado' : 'Agenda não conectada'}</span></div>
  </div>;
}
