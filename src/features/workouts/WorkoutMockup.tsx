import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Activity, ArrowLeft, ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Dumbbell, Images, Pencil, Ruler, Trash2, UserRound, HeartPulse } from 'lucide-react';
import { useAuth } from '../auth/auth-state';
import { AccountProfileEditor } from '../auth/AccountProfileEditor';
import { useTrainingPlan } from './use-training-plan';
import { focusLabel, trainingDayLabel, assertCustomExercisePhotoLimit, type CustomExercise } from './workout-plan';
import { exerciseThumbnail, findPlannedExercise, loadExerciseLibrary } from './exercise-library';
import { PlannedExerciseDetails } from './ExerciseLibrary';
import { WorkoutAnalysis } from './WorkoutAnalysis';
import { WorkoutBodyPanel } from './WorkoutBodyPanel';
import { WorkoutGamification } from './WorkoutGamification';
import { WorkoutNotifications } from './WorkoutNotifications';
import { BodyProgressPanel } from './BodyProgressPanel';
import { BodyPhotosPage } from './BodyPhotosPage';
import { startWorkout } from './workout-session';
import { WorkoutHistoryEditor } from './WorkoutHistoryEditor';
import { WorkoutExport } from './WorkoutExport';
import { completedWorkoutSessions } from './workout-gamification';
import { CardioPanel } from './CardioPanel';
import { createCardioOnlyPlan } from './workout-plan';
import {exerciseQuantityLabel} from './workout-units';
import { muscleRecoverySnapshot, nextRecoveryReadyWorkout, workoutPlanReview, type MuscleRecoveryStatus } from './workout-recovery';
import { useWorkoutClock } from './use-workout-clock';
import { weekDateKeys } from '../../lib/week';
import type { WorkoutSession } from './workout-session';
import './workouts.css';
import './workout-mockup.css';

type Tab = 'home' | 'plan' | 'cardio' | 'progress' | 'profile' | 'body' | 'measurements' | 'photos';
const labels: Record<Exclude<Tab,'body'|'measurements'|'photos'>, string> = { home: 'Visão geral', plan: 'Fichas', cardio: 'Cardio', progress: 'Evolução', profile: 'Perfil' };
function readTab(value:string|null):Tab{return value==='plan'||value==='cardio'||value==='progress'||value==='profile'||value==='body'||value==='measurements'||value==='photos'?value:'home';}
const emptySessions: WorkoutSession[] = [];
const weekMs = 7 * 24 * 60 * 60 * 1000;
const formatDuration = (seconds: number) => `${Math.floor(seconds / 60)} min`;
const localDateKey = (date: Date | string | number) => {
  const value = new Date(date);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
};
const weekdayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
function WeeklyActivityStrip({ now, activityDates }: { now: number; activityDates: Set<string> }) {
  const today = localDateKey(now);
  return <ol className="wm-week-activity" aria-label="Atividade nesta semana">{weekDateKeys(today).map((key, index) => {
    const name = weekdayNames[(index + 1) % 7];
    const isActive = activityDates.has(key);
    const isToday = key === today;
    const dayNumber = Number(key.slice(-2));
    return <li key={key} className={isToday ? 'today' : ''} aria-label={`${name}, dia ${dayNumber}${isActive ? ', atividade registrada' : ''}${isToday ? ', hoje' : ''}`}><span>{name}</span><span className={`wm-week-activity-day${isActive ? ' active' : ''}${isToday ? ' today' : ''}`}>{isActive ? <Check size={15} strokeWidth={3}/> : dayNumber}</span></li>;
  })}</ol>;
}
const calendarActivityLabels = { strength: 'Força', cardio: 'Cardio', both: 'Força e cardio' };

function CalendarActivityIcons({ activity }: { activity: keyof typeof calendarActivityLabels }) {
  return <span className={`wm-calendar-marker ${activity}`} aria-hidden="true">
    {activity !== 'cardio' && <Dumbbell size={11} strokeWidth={2.5}/>}
    {activity !== 'strength' && <HeartPulse size={11} strokeWidth={2.5}/>}
  </span>;
}

function MonthlyActivityCalendar({ now, strengthDates, cardioDates }: { now: number; strengthDates: Set<string>; cardioDates: Set<string> }) {
  const [month, setMonth] = useState(() => { const date = new Date(now); return new Date(date.getFullYear(), date.getMonth(), 1); });
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const currentMonth = new Date(now).getMonth() === month.getMonth() && new Date(now).getFullYear() === month.getFullYear();
  const monthLabel = month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return <section className="wm-card wm-activity-calendar" aria-labelledby="wm-activity-calendar-title">
    <div className="wm-calendar-heading"><div><span className="eyebrow">CONSTÂNCIA</span><h2 id="wm-activity-calendar-title">Atividade no mês</h2></div><div className="wm-calendar-controls"><button type="button" aria-label="Mês anterior" onClick={() => setMonth(value => new Date(value.getFullYear(), value.getMonth() - 1, 1))}><ChevronLeft size={18}/></button><strong aria-live="polite">{monthLabel}</strong><button type="button" aria-label="Próximo mês" disabled={currentMonth} onClick={() => setMonth(value => new Date(value.getFullYear(), value.getMonth() + 1, 1))}><ChevronRight size={18}/></button></div></div>
    <div className="wm-calendar-weekdays" aria-hidden="true">{weekdayNames.map(day => <span key={day}>{day}</span>)}</div>
    <ol className="wm-calendar-grid" aria-label={`Dias de ${monthLabel}`}>{Array.from({ length: month.getDay() }, (_, index) => <li key={`blank-${index}`} aria-hidden="true"/>)}{Array.from({ length: daysInMonth }, (_, index) => {
      const date = new Date(month.getFullYear(), month.getMonth(), index + 1);
      const key = localDateKey(date);
      const hasStrength = strengthDates.has(key);
      const hasCardio = cardioDates.has(key);
      const activity = hasStrength && hasCardio ? 'both' : hasStrength ? 'strength' : hasCardio ? 'cardio' : null;
      const isToday = key === localDateKey(now);
      return <li key={key} className={`${activity ? `active ${activity}` : ''}${isToday ? ' today' : ''}`} aria-label={`${date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}${activity ? `, ${calendarActivityLabels[activity]}` : ''}${isToday ? ', hoje' : ''}`}>
        <span>{index + 1}</span>
        {activity && <CalendarActivityIcons activity={activity}/>}
      </li>;
    })}</ol>
    <ul className="wm-calendar-legend" aria-label="Tipos de atividade">
      <li><CalendarActivityIcons activity="strength"/>{calendarActivityLabels.strength}</li>
      <li><CalendarActivityIcons activity="cardio"/>{calendarActivityLabels.cardio}</li>
      <li><CalendarActivityIcons activity="both"/>{calendarActivityLabels.both}</li>
    </ul>
  </section>;
}
function completedDuration(session: WorkoutSession) {
  if (!session.finishedAt) return 0;
  return Math.max(0, Math.round((Date.parse(session.finishedAt) - Date.parse(session.startedAt)) / 1000));
}

function MuscleRecoveryBoard({ statuses }: { statuses: MuscleRecoveryStatus[] }) {
  const recovering = statuses.filter(item => item.state === 'recovering').length;
  const ready = statuses.filter(item => item.state === 'ready').length;
  const untrained = statuses.filter(item => item.state === 'untrained').length;
  const hasHistory = recovering + ready > 0;
  const groupsByState = {
    ready: statuses.filter(item => item.state === 'ready'),
    recovering: statuses.filter(item => item.state === 'recovering'),
    untrained: statuses.filter(item => item.state === 'untrained'),
  };
  return <section className="wm-recovery-board" aria-labelledby="wm-recovery-title">
    <div className="wm-recovery-heading"><div><span className="eyebrow">RECUPERAÇÃO</span><h2 id="wm-recovery-title">Seus músculos</h2></div><span className="wm-recovery-count">{hasHistory ? `${ready} prontos` : 'Sem histórico'}</span></div>
    <div className="wm-recovery-totals" aria-label={`${ready} grupos prontos, ${recovering} em recuperação e ${untrained} sem registro`}>
      <span className="ready"><i/> {ready} prontos</span><span className="recovering"><i/> {recovering} descansando</span>{untrained > 0 && <span className="untrained"><i/> {untrained} sem dados</span>}
    </div>
    <details className="wm-recovery-details">
      <summary>Ver grupos e tempo de descanso</summary>
      <div className="wm-recovery-groups">
        {(['recovering', 'ready', 'untrained'] as const).map(state => groupsByState[state].length > 0 && <div className={`wm-recovery-group ${state}`} key={state}>
          <strong>{state === 'recovering' ? 'Descansando' : state === 'ready' ? 'Prontos' : 'Sem registro'}</strong>
          <div>{groupsByState[state].map(item => <span className="wm-recovery-chip" key={item.focus}>{focusLabel(item.focus)}{state === 'recovering' ? ` · ${item.remainingHours}h` : ''}{item.inNextWorkout ? ' · próximo' : ''}</span>)}</div>
        </div>)}
        <p className="wm-recovery-footnote">Referência de 48h desde a última série registrada. É uma orientação de planejamento, não uma medição da fadiga.</p>
      </div>
    </details>
  </section>;
}

export function WorkoutMockup() {
  const [, setExerciseCatalogReady] = useState(false);
  useEffect(() => {
    let active = true;
    void loadExerciseLibrary().then(() => { if (active) setExerciseCatalogReady(true); });
    return () => { active = false; };
  }, []);
  const navigate = useNavigate();
  const [searchParams,setSearchParams] = useSearchParams();
  const auth = useAuth();
  const { plan, loading, error, status, pendingSync, persist, conflict, resolve, retrySync, checking, resolving } = useTrainingPlan(auth.session?.user.id);
  const [cardioOnlyPlan]=useState(()=>createCardioOnlyPlan());
  const cardioPlan=plan||cardioOnlyPlan;
  const tab=readTab(searchParams.get('tab'));
  const startingRef = useRef(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<{ weekday: number; message: string } | null>(null);
  const [launchError, setLaunchError] = useState('');
  const [revealedHistoryId, setRevealedHistoryId] = useState<string | null>(null);
  const [historyTouchStart, setHistoryTouchStart] = useState<{ id: string; x: number } | null>(null);
  const [editingHistoryId, setEditingHistoryId] = useState<string | null>(null);
  const [historyLimit, setHistoryLimit] = useState(20);
  const sessions = plan?.sessions || emptySessions;
  const now = useWorkoutClock();
  const completedSessions = completedWorkoutSessions(sessions);
  const strengthDates = new Set(completedSessions.map(session => localDateKey(session.finishedAt!)));
  const cardioDates = new Set((plan?.cardio || []).map(entry => entry.date));
  const activityDates = new Set([...strengthDates, ...cardioDates]);
  const recoveryRecommendation = plan ? nextRecoveryReadyWorkout(plan.days, sessions, new Date(now)) : undefined;
  const scheduledPlan = recoveryRecommendation?.day;
  const recoveryGroups = plan ? muscleRecoverySnapshot(plan.days, sessions, new Date(now), scheduledPlan) : [];
  const planReview = plan ? workoutPlanReview(plan, new Date(now)) : undefined;
  const activeSession = sessions.find(session => !session.finishedAt);
  const recentSessions = sessions.filter(session => {
    const startedAt = Date.parse(session.startedAt);
    return startedAt <= now && now - startedAt <= weekMs;
  });
  const completeRecent = completedWorkoutSessions(recentSessions);
  const cardioRecent=(plan?.cardio||[]).filter(entry=>{const date=new Date(`${entry.date}T12:00:00`);return now-Date.parse(`${entry.date}T12:00:00`)<=weekMs&&date<=new Date(now);});
  const loggedMinutes = completeRecent.reduce((sum, session) => sum + completedDuration(session), 0)+cardioRecent.reduce((sum,entry)=>sum+entry.minutes,0);
  const completedSets = completeRecent.reduce((sum, session) => sum + session.sets.filter(set => set.kind !== 'warmup').length, 0);
  const trainedGroups = [...new Set(completeRecent.flatMap(session => session.exercises.filter((_, index) => session.sets.some(set => set.exerciseIndex === index && set.kind !== 'warmup')).map(exercise => exercise.focus)))];
  const name = auth.profileName && auth.profileName !== 'Minha vida, em ordem'
    ? auth.profileName.split(/\s+/)[0]
    : '';
  const initial = name.slice(0, 1).toLocaleUpperCase('pt-BR');
  function selectTab(next:Tab){
    setSearchParams(current=>{const params=new URLSearchParams(current);params.delete('view');params.delete('ficha');if(next==='home')params.delete('tab');else params.set('tab',next);return params;},{replace:true});
  }
  const openTraining = async (weekday?: number) => {
    if (startingRef.current) return;
    if (activeSession) { navigate('/treinos?view=legacy'); return; }
    if (weekday === undefined || !plan?.days.some(day => day.weekday === weekday)) return;
    startingRef.current = true;
    setStarting(true);
    setStartError(null);
    try {
      await persist(startWorkout(plan, weekday));
      navigate('/treinos?view=legacy');
    } catch (reason) {
      setStartError({ weekday, message: reason instanceof Error ? reason.message : 'Não foi possível iniciar o treino.' });
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  };
  async function saveExerciseForDay(weekday:number,exerciseIndex:number,currentCustomId:string|undefined,custom:CustomExercise){
    if(!plan)throw new Error('Sua ficha não está disponível para salvar.');
    const customExercises=[...(plan.customExercises||[]).filter(item=>item.id!==custom.id&&item.id!==currentCustomId),custom];
    assertCustomExercisePhotoLimit(plan.customExercises||[],customExercises);
    const days=plan.days.map(day=>{
      const exercises=day.exercises.map((item,index)=>day.weekday===weekday&&index===exerciseIndex?{...item,name:custom.name,focus:custom.focus,customExerciseId:custom.id}:{...item});
      return {...day,exercises,focus:[...new Set(exercises.map(item=>item.focus))]};
    });
    await persist({...plan,customExercises,days});
  }
  async function deleteHistorySession(session: WorkoutSession) {
    const date = new Date(session.startedAt).toLocaleDateString('pt-BR');
    if (!plan || !window.confirm(`Excluir o treino “${session.title}” de ${date}? Esta ação não pode ser desfeita.`)) return;
    setLaunchError('');
    try {
      await persist({ ...plan, sessions: sessions.filter(item => item.id !== session.id) });
      setRevealedHistoryId(null);
    } catch (reason) {
      setLaunchError(reason instanceof Error ? reason.message : 'Não foi possível excluir este treino.');
    }
  }
  function historyRow(session: WorkoutSession) {
    const revealed = revealedHistoryId === session.id;
    return <div key={session.id} className="wm-history-item">
      <div className={`wm-history-row ${revealed ? 'revealed' : ''}`}
      onTouchStart={event => setHistoryTouchStart({ id: session.id, x: event.touches[0]?.clientX ?? 0 })}
      onTouchEnd={event => {
        if (historyTouchStart?.id !== session.id) return;
        const delta = (event.changedTouches[0]?.clientX ?? historyTouchStart.x) - historyTouchStart.x;
        if (delta < -40) setRevealedHistoryId(session.id);
        else if (delta > 40) setRevealedHistoryId(null);
        setHistoryTouchStart(null);
      }}
      onKeyDown={event => { if (event.key === 'Escape') setRevealedHistoryId(null); }}>
      <div className="wm-history-actions" aria-label={`Ações de ${session.title}`}>
        <button type="button" aria-label={`Editar treino ${session.title}`} title="Editar treino" tabIndex={revealed ? 0 : -1} onClick={() => setEditingHistoryId(session.id)}><Pencil size={17}/></button>
        <button type="button" aria-label={`Excluir treino ${session.title}`} title="Excluir treino" tabIndex={revealed ? 0 : -1} onClick={() => void deleteHistorySession(session)}><Trash2 size={17}/></button>
      </div>
      <article tabIndex={0} onFocus={() => setRevealedHistoryId(session.id)} aria-label={`${session.title}, ${new Date(session.startedAt).toLocaleDateString('pt-BR')}. Arraste para a esquerda para editar ou excluir.`}>
        <CalendarDays size={17}/><div><b>{session.title}</b><small>{new Date(session.startedAt).toLocaleDateString('pt-BR')} · {session.sets.length} séries</small></div><span>{session.finishedAt ? 'Concluído' : 'Em andamento'}</span>
      </article>
      </div>
      {editingHistoryId === session.id && <div className="wm-history-edit-panel"><WorkoutHistoryEditor key={session.id} session={session} editingInitially onSave={async updated => { if (!plan) return; await persist({ ...plan, sessions: sessions.map(item => item.id === updated.id ? updated : item) }); setEditingHistoryId(null); setRevealedHistoryId(null); }}/></div>}
    </div>;
  }

  if (loading) return <section className="panel workout-loading" role="status">Carregando seus dados de treino…</section>;
  return <section className="workout-mockup" aria-label="Área de treinos TUUDO">
    <header className="wm-module-head"><div><span className="eyebrow">{['body','measurements','photos'].includes(tab) ? 'ACOMPANHAMENTO CORPORAL' : 'MOVIMENTO'}</span><h1>{tab === 'measurements' ? 'Dados e medidas' : tab==='photos'?'Fotos de evolução':tab==='body'?'Acompanhamento':'Treinos'}</h1></div><button className="wm-account-button" aria-label={['body','measurements'].includes(tab) ? 'Voltar ao perfil' : tab==='photos'?'Voltar ao acompanhamento':'Abrir perfil'} onClick={() => selectTab(['body','measurements'].includes(tab)?'profile':'body')}>{['body','measurements','photos'].includes(tab) ? <ArrowLeft size={19}/> : <UserRound size={19}/>}</button></header>
    {!['body','measurements','photos'].includes(tab) && <nav className="wm-nav" aria-label="Navegação interna de treinos">{(Object.keys(labels) as Exclude<Tab,'body'|'measurements'|'photos'>[]).map(key => <button key={key} aria-current={tab === key ? 'page' : undefined} className={tab === key ? 'active' : ''} onClick={() => selectTab(key)}>{labels[key]}</button>)}</nav>}
    <div className="wm-scroll" key={tab}>
      {(error || launchError) && <p className="wm-message" role="status">{launchError || error}</p>}
      {conflict && <section className="wm-card wm-sync-conflict" role="alert" aria-labelledby="wm-sync-conflict-title">
        <div><span className="eyebrow">SINCRONIZAÇÃO PENDENTE</span><h2 id="wm-sync-conflict-title">A ficha da sua conta foi atualizada</h2></div>
        <p>Este aparelho também tem alterações salvas. Exporte a versão local se quiser guardá-la e escolha qual ficha manter.</p>
        <div className="wm-sync-actions">
          <button type="button" className="wm-primary-label" disabled={Boolean(resolving)} aria-busy={resolving==='account'} onClick={() => void resolve(false)}>{resolving==='account'?'Carregando versão da conta…':'Usar versão da conta'}</button>
          <button type="button" className="wm-text-action" disabled={Boolean(resolving)} aria-busy={resolving==='local'} onClick={() => void resolve(true)}>{resolving==='local'?'Enviando versão deste aparelho…':'Manter versão deste aparelho'}</button>
        </div>
      </section>}
      {!conflict && auth.session?.user.id && <div className={`wm-sync-status${pendingSync?' is-pending':''}`}>
        <span role="status" aria-live="polite">{pendingSync ? navigator.onLine ? 'Alterações salvas neste aparelho. Aguardando envio à sua conta.' : 'Sem conexão. Suas alterações estão salvas neste aparelho.' : !navigator.onLine ? 'Sem conexão. Exibindo a última ficha salva neste aparelho.' : status || 'Ficha sincronizada com sua conta.'}</span>
        <button type="button" onClick={() => void retrySync()} disabled={!navigator.onLine||checking} aria-busy={checking}>{checking?'Verificando…':pendingSync ? 'Tentar sincronizar' : 'Verificar atualizações'}</button>
      </div>}
      {tab === 'home' && <div className="wm-page wm-stack wm-home-page">
        <section className="wm-evolution-hero wm-home-overview" aria-labelledby="wm-home-overview-title">
          <div className="wm-evolution-heading">
            <div><span className="eyebrow">SEU RITMO, SEUS REGISTROS</span><h2 id="wm-home-overview-title">Olá{name ? `, ${name}` : ''}</h2><p>Um panorama da sua atividade nos últimos 7 dias.</p></div>
            <span className="wm-evolution-mark" aria-hidden="true"><Activity size={21}/></span>
          </div>
          <div className="wm-evolution-stats" aria-label="Resumo dos últimos 7 dias">
            <article><span>Treinos de força</span><strong>{completeRecent.length}</strong><small>{completeRecent.length === 1 ? 'sessão concluída' : 'sessões concluídas'}</small></article>
            <article><span>Tempo ativo</span><strong>{loggedMinutes ? formatDuration(loggedMinutes) : '0 min'}</strong><small>{cardioRecent.length ? `inclui ${cardioRecent.length} ${cardioRecent.length===1?'sessão de cardio':'sessões de cardio'}` : 'minutos de treino e cardio'}</small></article>
            <article><span>Séries de trabalho</span><strong>{completedSets}</strong><small>sem séries de aquecimento</small></article>
          </div>
        </section>
        {planReview && <aside className={`wm-card wm-plan-review${planReview.due ? ' due' : ''}`} role="status"><b>{planReview.due ? 'Hora de revisar sua ficha' : 'Ciclo da ficha'}</b><p>{planReview.due ? `Já se passaram seis semanas desde o primeiro treino (${planReview.startDate.toLocaleDateString('pt-BR')}). Revise com seu profissional se faz sentido trocar a ficha.` : `A revisão está prevista para ${planReview.dueDate.toLocaleDateString('pt-BR')} · ${planReview.daysRemaining} ${planReview.daysRemaining === 1 ? 'dia' : 'dias'}.`}</p></aside>}
        {activeSession ? <button className="wm-today" onClick={() => void openTraining()}><div className="wm-today-main"><span className="wm-bolt"><Activity size={22}/></span><div><small>Treino em andamento</small><strong>{activeSession.title}</strong></div><ChevronRight size={18}/></div><span className="wm-primary-label">Retomar treino <ArrowRight size={16}/></span></button> : scheduledPlan && recoveryRecommendation ? <button className="wm-today" disabled={starting} onClick={() => void openTraining(scheduledPlan.weekday)}><div className="wm-today-main"><span className="wm-bolt"><Dumbbell size={22}/></span><div><small>Próximo treino · {trainingDayLabel(plan?.days.findIndex(day => day.weekday === scheduledPlan.weekday) ?? 0)}</small><strong>{scheduledPlan.title}</strong></div><ChevronRight size={18}/></div><div className="wm-today-meta"><span>{scheduledPlan.exercises.length} exercícios</span><span>{scheduledPlan.focus.map(focusLabel).join(' · ')}</span></div><span className="wm-recovery-note">{recoveryRecommendation.mostRecoveredNow?.lastPerformedAt ? `Indicada por ser a ficha recuperada há mais tempo sem treino. Última vez: ${new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' }).format(new Date(recoveryRecommendation.mostRecoveredNow.lastPerformedAt))}.` : 'Ainda não há treino concluído desta ficha; por isso ela aparece como a mais antiga.'}{!recoveryRecommendation.mostRecoveredNow?.ready ? ' A referência de descanso ainda não foi completada.' : ''}</span><span className="wm-primary-label">{starting ? 'Iniciando…' : 'Iniciar treino'} <ArrowRight size={16}/></span></button> : <section className="wm-empty"><span className="wm-bolt"><Dumbbell size={22}/></span><h2>Seu próximo treino começa com uma ficha.</h2><p>Monte a ficha manualmente do zero ou peça uma sugestão editável.</p><button className="wm-primary-label" onClick={() => navigate('/treinos?view=legacy&create=manual')}>Criar ficha em branco <ArrowRight size={16}/></button><button className="wm-text-action" onClick={() => navigate('/treinos?view=legacy')}>Montar sugestão do TUUDO</button></section>}
        {startError && <p className="wm-message" role="alert">{startError.message}</p>}
        {!activeSession && scheduledPlan && recoveryRecommendation && recoveryGroups.length > 0 && <MuscleRecoveryBoard statuses={recoveryGroups}/>}
        <section className="wm-activity-shortcuts" aria-label="Atalhos de atividade"><button onClick={()=>selectTab('cardio')}><HeartPulse size={20}/><span><strong>Registrar cardio</strong><small>Meta semanal e histórico</small></span><ChevronRight size={17}/></button><button onClick={()=>navigate('/treinos?view=legacy&create=quick')}><Dumbbell size={20}/><span><strong>Treino avulso</strong><small>Escolha exercícios para hoje</small></span><ChevronRight size={17}/></button></section>
        <section className="wm-week-summary"><div className="wm-section-heading"><h2>Constância nesta semana</h2><button onClick={() => selectTab('progress')}>Ver evolução</button></div><WeeklyActivityStrip now={now} activityDates={activityDates}/></section>
        {plan && <WorkoutGamification plan={plan}/>}
        <details className="wm-home-details">
          <summary><span><strong>Grupos trabalhados</strong><small>Últimos 7 dias</small></span><span>{trainedGroups.length}</span></summary>
          {trainedGroups.length ? <div className="wm-group-chips">{trainedGroups.map(group => <span key={group}>{focusLabel(group)}</span>)}</div> : <p>Os grupos aparecem aqui após um treino concluído com séries de trabalho.</p>}
        </details>
        {recentSessions.length > 0 && <details className="wm-home-details"><summary><span><strong>Atividade recente</strong><small>Últimos registros</small></span><span>{Math.min(recentSessions.length,3)}</span></summary><div className="wm-recent-list">{recentSessions.slice().sort((a,b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)).slice(0,3).map(session => <article key={session.id}><CalendarDays size={17}/><div><b>{session.title}</b><small>{new Date(session.startedAt).toLocaleDateString('pt-BR')} · {session.sets.filter(set => set.kind !== 'warmup').length} séries de trabalho</small></div><span>{session.finishedAt ? 'Concluído' : 'Em andamento'}</span></article>)}</div><button className="wm-text-action" onClick={() => selectTab('progress')}>Abrir histórico completo</button></details>}
      </div>}

      {tab === 'plan' && <div className="wm-page wm-stack"><div className="wm-progress-title"><div><span className="eyebrow">PLANEJAMENTO</span><h2>Suas fichas</h2></div><button className="wm-text-action" onClick={() => navigate('/treinos?view=legacy')}>Gerenciar</button></div><button className="wm-primary-label" onClick={() => navigate('/treinos?view=legacy&create=manual')}>Criar ficha em branco <ArrowRight size={16}/></button>{plan?.days.length&&!plan.cardioOnly ? plan.days.map((day, index) => <article className="wm-card wm-day-card" key={day.weekday} ><div className="wm-day-heading"><span>{trainingDayLabel(index)}</span></div><h2>{day.title}</h2><p>{day.focus.map(focusLabel).join(' · ')}</p><div className="wm-exercise-list">{day.exercises.map((exercise, exerciseIndex) => { const libraryItem = findPlannedExercise(exercise.name, exercise.customExerciseId, plan.customExercises);
        const photo = libraryItem?.imageDataUrl;
        const thumbnail = exerciseThumbnail(libraryItem);
        return <div key={`${exercise.name}-${exerciseIndex}`}>{thumbnail ? <img className={photo ? "wm-exercise-thumb wm-exercise-thumb-personal" : "wm-exercise-thumb"} src={thumbnail} alt={`Demonstração de ${exercise.name}`} loading="lazy"/> : <span className="wm-number">{exerciseIndex + 1}</span>}<div><b>{exercise.name}</b><small>{focusLabel(exercise.focus)} · {exercise.sets} séries × {exerciseQuantityLabel(exercise.reps)} · descanso {exercise.restSeconds}s</small><PlannedExerciseDetails name={exercise.name} customExerciseId={exercise.customExerciseId} customExercises={plan.customExercises} onSaveCustomExercise={(custom,currentId)=>saveExerciseForDay(day.weekday,exerciseIndex,currentId,custom)}/></div></div>})}</div>{startError?.weekday === day.weekday && <p className="wm-message" role="alert">{startError.message}</p>}<button className="wm-primary-label" disabled={starting || !day.exercises.length} onClick={() => void openTraining(day.weekday)}>{activeSession ? 'Retomar treino em andamento' : starting ? 'Iniciando…' : day.exercises.length ? 'Iniciar esta ficha' : 'Adicione exercícios para iniciar'} <ArrowRight size={16}/></button></article>) : <section className="wm-empty"><h2>Nenhuma ficha criada</h2><p>Monte uma ficha vazia ou crie uma sugestão editável.</p><button className="wm-primary-label" onClick={() => navigate('/treinos?view=legacy&create=manual')}>Começar do zero <ArrowRight size={16}/></button><button className="wm-text-action" onClick={() => navigate('/treinos?view=legacy')}>Criar sugestão do TUUDO</button></section>}</div>}

      {tab === 'cardio' && <div className="wm-page wm-stack"><CardioPanel scope={auth.session?.user.id||'demo'} plan={cardioPlan} onSave={persist}/></div>}

      {tab === 'progress' && <div className="wm-page wm-stack wm-evolution-page">
        <section className="wm-evolution-hero" aria-labelledby="wm-evolution-title">
          <header className="wm-evolution-heading">
            <div><span className="eyebrow">SEU RITMO, SEUS REGISTROS</span><h2 id="wm-evolution-title">Evolução</h2><p>Um panorama da sua atividade nos últimos 7 dias.</p></div>
            <span className="wm-evolution-mark" aria-hidden="true"><Activity size={21}/></span>
          </header>
          <div className="wm-evolution-stats" aria-label="Resumo dos últimos 7 dias">
            <article><span>Treinos de força</span><strong>{completeRecent.length}</strong><small>{completeRecent.length === 1 ? 'sessão concluída' : 'sessões concluídas'}</small></article>
            <article><span>Tempo ativo</span><strong>{loggedMinutes ? formatDuration(loggedMinutes) : '0 min'}</strong><small>{cardioRecent.length ? `inclui ${cardioRecent.length} ${cardioRecent.length===1?'sessão de cardio':'sessões de cardio'}` : 'força e cardio registrados'}</small></article>
            <article><span>Séries de trabalho</span><strong>{completedSets}</strong><small>sem séries de aquecimento</small></article>
          </div>
        </section>
        <MonthlyActivityCalendar now={now} strengthDates={strengthDates} cardioDates={cardioDates}/>
        <section className="wm-evolution-groups">
          <header><div><span className="eyebrow">FOCO RECENTE</span><h2>Grupos trabalhados</h2></div><span>7 dias</span></header>
          {trainedGroups.length ? <div className="wm-group-chips">{trainedGroups.map(group => <span key={group}>{focusLabel(group)}</span>)}</div> : <p className="wm-muted-card">Os grupos aparecem aqui depois que você conclui treinos com séries de trabalho.</p>}
        </section>
        <div className="wm-evolution-detail"><WorkoutAnalysis sessions={sessions}/></div>
        <div className="wm-evolution-detail"><WorkoutBodyPanel sessions={sessions}/></div>
        <details className="wm-evolution-history">
          <summary><span><strong>Histórico de treinos</strong><small>Consulte ou ajuste sessões concluídas</small></span><span>{sessions.filter(session=>session.finishedAt).length}</span></summary>
          {sessions.filter(session=>session.finishedAt).length ? <><div className="wm-recent-list">{sessions.filter(session=>session.finishedAt).slice().sort((a,b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)).slice(0,historyLimit).map(historyRow)}</div>{sessions.filter(session=>session.finishedAt).length>historyLimit&&<button type="button" className="wm-text-action" onClick={()=>setHistoryLimit(limit=>limit+20)}>Carregar mais treinos</button>}</> : <p className="wm-muted-card">Seu histórico será formado pelos treinos concluídos.</p>}
        </details>
      </div>}

      {tab === 'profile' && <div className="wm-page wm-stack"><article className="wm-card wm-profile"><div className="wm-avatar wm-avatar-large">{initial}</div><div><h2>{name}</h2><small>{auth.session?.user.email || 'Perfil deste dispositivo'}</small></div></article><AccountProfileEditor/><section className="wm-settings"><button onClick={() => navigate('/treinos?view=legacy')}><Dumbbell size={18}/><span>Gerenciar meus treinos</span><ChevronRight size={14}/></button><WorkoutNotifications plan={plan||undefined} userId={auth.session?.user.id} onSave={persist}/><button onClick={() => selectTab('body')}><UserRound size={18}/><span>Dados e medidas</span><ChevronRight size={14}/></button></section>{plan&&<WorkoutExport plan={plan}/>}</div>}
      {tab === 'body' && <div className="wm-page wm-stack"><section className="body-progress-hub"><div><span className="eyebrow">ACOMPANHAMENTO CORPORAL</span><h2>Acompanhe suas mudanças</h2><p>Registre medidas e fotos em áreas separadas, quando quiser.</p></div><div className="body-progress-hub-options"><button type="button" className="body-progress-hub-card" onClick={()=>selectTab('measurements')}><span><Ruler size={21}/></span><div><b>Medidas corporais</b><small>Peso, circunferências e histórico</small></div><ChevronRight size={18}/></button><button type="button" className="body-progress-hub-card" onClick={()=>selectTab('photos')}><span><Images size={21}/></span><div><b>Fotos de evolução</b><small>Galeria por data e comparação visual</small></div><ChevronRight size={18}/></button></div></section></div>}
      {tab === 'measurements' && <div className="wm-page wm-stack">{plan ? <BodyProgressPanel plan={plan} onSave={persist} onOpenPhotos={date=>{setSearchParams(current=>{const params=new URLSearchParams(current);params.set('tab','photos');if(date)params.set('date',date);else params.delete('date');return params;},{replace:true});}}/> : <section className="wm-empty"><h2>Suas medidas começam aqui</h2><p>Crie ou carregue sua ficha de treino para registrar peso e medidas.</p><button className="wm-primary-label" onClick={() => selectTab('profile')}>Voltar ao perfil</button></section>}</div>}
      {tab === 'photos' && <div className="wm-page wm-stack">{plan ? <BodyPhotosPage plan={plan} onSave={persist} openDate={searchParams.get('date')} onClearOpenDate={()=>setSearchParams(current=>{const params=new URLSearchParams(current);params.delete('date');return params;},{replace:true})}/> : <section className="wm-empty"><h2>Suas fotos de evolução começam aqui</h2><p>Adicione registros por data para organizar sua galeria.</p><button className="wm-primary-label" onClick={() => selectTab('body')}>Voltar ao acompanhamento</button></section>}</div>}
    </div>
  </section>;
}
