import { useEffect, useMemo, useState } from 'react';
import { Bell, CalendarDays, CheckCircle2, ChevronRight, CircleAlert, Droplets, Dumbbell, Wallet } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../features/auth/auth-state';
import { useAgendaEvents } from '../features/calendar/useAgendaEvents';
import type { Task } from '../features/tasks/useTasks';
import { useTrainingPlan } from '../features/workouts/use-training-plan';
import { nextRecoveryReadyWorkout } from '../features/workouts/workout-recovery';
import { validateFinanceSnapshot } from '../features/data/backup';
import { buildDueAlerts, dueStatus } from '../features/finance/due-alerts';
import { budgetSpendingByCategory, currentSaoPauloMonth } from '../features/finance/reports-data';
import { money, type FinanceData } from '../features/finance/finance-data';
import { supabase } from '../lib/supabase';

type PendingAlert = { title: string; detail: string; to: string; kind: 'finance'|'water'|'agenda'|'workout'|'task' };
const noBudgets: Array<{ category: string; limit_cents: number }> = [];
const itemCountLabel=(count:number)=>`${count} ${count===1?'item':'itens'}`;

function formatAgendaDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}

export function NotificationsCenter({ tasks = [] }: { tasks?: Task[] }) {
  const auth = useAuth();
  const userId = auth.session?.user.id;
  const [telegram, setTelegram] = useState<boolean | null>(null);
  const [hasCalendarReminders, setHasCalendarReminders] = useState<boolean | null>(null);
  const [push, setPush] = useState<boolean | null>(null);
  const [pushWorking, setPushWorking] = useState(false);
  const [pushMessage, setPushMessage] = useState('');
  const [workoutReminder, setWorkoutReminder] = useState<boolean | null>(null);
  const [morningSummary, setMorningSummary] = useState<{ enabled: boolean; hour: number; minute: number } | null>(null);
  const [financeData, setFinanceData] = useState<{ userId: string; finance: FinanceData | null; budgets: Array<{ category: string; limit_cents: number }>; water: { enabled: boolean; target: number; total: number } | null } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const agenda = useAgendaEvents(userId);
  const { plan, pendingSync, conflict } = useTrainingPlan(userId);
  const permission = typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
  const currentFinanceData = financeData?.userId === userId ? financeData : null;
  const finance = currentFinanceData?.finance ?? null;
  const budgets = currentFinanceData?.budgets ?? noBudgets;
  const water = currentFinanceData?.water ?? null;

  async function enablePush() {
    if (!userId || !supabase || pushWorking) return;
    setPushWorking(true);
    setPushMessage('');
    try {
      if (!window.isSecureContext || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) throw new Error('Este navegador não oferece notificações push.');
      const [permission, keyResult, registration] = await Promise.all([
        Notification.permission === 'default' ? Notification.requestPermission() : Promise.resolve(Notification.permission),
        supabase.functions.invoke('push-subscriptions', { body: { action: 'public-key' } }),
        navigator.serviceWorker.ready,
      ]);
      if (permission !== 'granted') throw new Error(permission === 'denied' ? 'Permissão bloqueada. Libere as notificações nas configurações do navegador.' : 'A permissão para notificações não foi concedida.');
      if (keyResult.error || typeof keyResult.data?.publicKey !== 'string') throw new Error('O serviço de notificações não está disponível agora. Tente novamente.');
      const key = keyResult.data.publicKey.replace(/-/g, '+').replace(/_/g, '/');
      const applicationServerKey = Uint8Array.from(atob(key.padEnd(Math.ceil(key.length / 4) * 4, '=')), character => character.charCodeAt(0));
      const subscription = await registration.pushManager.getSubscription() || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
      const saved = await supabase.functions.invoke('push-subscriptions', { body: { action: 'subscribe', subscription: subscription.toJSON() } });
      if (saved.error) { await subscription.unsubscribe(); throw saved.error; }
      setPush(true);
      setPushMessage('Notificações ativadas neste aparelho.');
    } catch (cause) {
      setPushMessage(cause instanceof Error ? cause.message : 'Não foi possível configurar as notificações.');
    } finally { setPushWorking(false); }
  }

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!userId || !supabase) return;
    let active = true;
    void Promise.all([
      supabase.from('telegram_connections').select('user_id').eq('user_id', userId).maybeSingle(),
      supabase.from('agenda_events').select('id').eq('user_id', userId).not('reminder_minutes', 'is', null).gt('starts_at', new Date().toISOString()).limit(1),
      supabase.from('training_plans').select('state').eq('user_id', userId).maybeSingle(),
      supabase.from('telegram_morning_preferences').select('enabled,delivery_hour,delivery_minute').eq('user_id', userId).maybeSingle(),
      'serviceWorker' in navigator ? navigator.serviceWorker.ready.then(registration => registration.pushManager.getSubscription()).catch(() => null) : Promise.resolve(null),
    ]).then(([connection, events, training, morning, subscription]) => {
      if (!active) return;
      setTelegram(Boolean(connection.data));
      setHasCalendarReminders(Boolean(events.data?.length));
      setPush(Boolean(subscription));
      setWorkoutReminder(Boolean((training.data?.state as { workoutReminders?: boolean } | null)?.workoutReminders));
      setMorningSummary(morning.data ? { enabled: morning.data.enabled, hour: morning.data.delivery_hour, minute: morning.data.delivery_minute } : { enabled: true, hour: 7, minute: 0 });
    });
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    if (!userId || !supabase) return;
    let active = true;
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const start = new Date(`${today}T00:00:00-03:00`).toISOString();
    const tomorrow = new Date(`${today}T12:00:00Z`); tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const end = new Date(`${tomorrow.toISOString().slice(0,10)}T00:00:00-03:00`).toISOString();
    void Promise.all([
      supabase.from('finance_snapshots').select('state').eq('user_id', userId).maybeSingle(),
      supabase.from('category_budgets').select('category,limit_cents').eq('user_id', userId).eq('month', `${currentSaoPauloMonth()}-01`).eq('currency', 'BRL'),
      supabase.from('water_preferences').select('enabled,target_ml').eq('user_id', userId).maybeSingle(),
      supabase.from('water_intakes').select('amount_ml').eq('user_id', userId).gte('consumed_at', start).lt('consumed_at', end),
    ]).then(([snapshot, budgetRows, waterPreference, intakes]) => {
      if (!active) return;
      let finance: FinanceData | null = null;
      try { finance = snapshot.data?.state ? validateFinanceSnapshot(snapshot.data.state) : null; } catch { finance = null; }
      setFinanceData({ userId, finance, budgets: budgetRows.data || [], water: waterPreference.data ? { enabled: waterPreference.data.enabled, target: waterPreference.data.target_ml, total: (intakes.data || []).reduce((sum, row) => sum + row.amount_ml, 0) } : null });
    }).catch(() => { if (active) setFinanceData({ userId, finance: null, budgets: [], water: null }); });
    return () => { active = false; };
  }, [userId]);

  const pendingAlerts = useMemo<PendingAlert[]>(() => {
    const result: PendingAlert[] = [];
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
    if (finance) {
      const accounts = new Set(finance.accounts.filter(item => item.currency === 'BRL').map(item => item.id));
      buildDueAlerts(finance, today, 'BRL', accounts, 7).slice(0, 3).forEach(item => result.push({ kind: 'finance', title: item.title, detail: `${dueStatus(item.daysUntilDue)} · ${money(item.cents, item.currency)}`, to: '/financas?view=summary' }));
      const month = currentSaoPauloMonth();
      const spending = budgetSpendingByCategory(finance, month, 'BRL');
      budgets.filter(item => item.limit_cents > 0).forEach(item => {
        const spent = spending.get(item.category) || 0;
        const percent = Math.round(spent / item.limit_cents * 100);
        if (percent < 80) return;
        const linked = new Set((finance.invoiceLinks || []).flatMap(link => link.movementIds));
        const examples = [...finance.movements.filter(movement => movement.type === 'despesa' && movement.category === item.category && movement.date.startsWith(month) && !linked.has(movement.id)).map(movement => movement.title), ...finance.charges.filter(charge => charge.category === item.category && charge.month === month).map(charge => charge.title)].slice(0, 2);
        result.push({ kind: 'finance', title: `${item.category}: ${percent}% do limite`, detail: `${money(spent)} de ${money(item.limit_cents)}${examples.length ? ` · inclui ${examples.join(', ')}` : ''}`, to: '/financas?view=budget' });
      });
    }
    if (water?.enabled && water.total < water.target) result.push({ kind: 'water', title: `Água: ${Math.round(water.total / water.target * 100)}% da meta`, detail: `Faltam ${water.target - water.total} ml para a meta diária.`, to: '/agua' });
    agenda.events.filter(event => Date.parse(event.starts_at) >= now).slice(0, 2).forEach(event => result.push({ kind: 'agenda', title: event.title, detail: `Próximo compromisso · ${formatAgendaDate(event.starts_at)}`, to: `/agenda?date=${event.starts_at.slice(0,10)}` }));
    if (conflict || pendingSync) result.push({ kind: 'workout', title: conflict ? 'Conflito de sincronização do treino' : 'Ficha ainda não sincronizada', detail: conflict ? 'Escolha qual versão manter na área Treinos.' : 'Alterações guardadas neste aparelho aguardam envio à conta.', to: '/treinos' });
    const openTasks = tasks.filter(task => !task.done).length;
    if (openTasks) result.push({ kind: 'task', title: `${openTasks} ${openTasks===1?'tarefa':'tarefas'} em aberto`, detail: 'Revise seu foco para hoje.', to: '/#today-tasks' });
    const recommendation = plan && nextRecoveryReadyWorkout(plan.days, plan.sessions || []);
    if (recommendation) result.push({ kind: 'workout', title: `Próxima ficha: ${recommendation.day.title}`, detail: 'Sugestão baseada na recuperação muscular e no histórico.', to: '/treinos' });
    return result;
  }, [agenda.events, budgets, conflict, finance, now, pendingSync, plan, tasks, water]);

  const state = (enabled: boolean | null, enabledText: string, disabledText: string) => enabled === null ? 'Verificando…' : enabled ? enabledText : disabledText;
  const pendingIcon = (kind: PendingAlert['kind']) => kind === 'water' ? <Droplets size={18}/> : kind === 'agenda' ? <CalendarDays size={18}/> : kind === 'workout' ? <Dumbbell size={18}/> : kind === 'task' ? <CheckCircle2 size={18}/> : <Wallet size={18}/>;
  return <section className="notifications-center" aria-labelledby="notifications-center-title">
    <header className="notifications-center-heading"><span className="eyebrow">LEMBRETES E AVISOS</span><h2 id="notifications-center-title">Central de notificações</h2><p>Veja o que está configurado e abra a área certa para ajustar cada lembrete.</p></header>
    <section className="notification-pending" aria-labelledby="notification-pending-title"><div className="notification-pending-heading"><div><h3 id="notification-pending-title">Pendências e próximos passos</h3><p>{pendingAlerts.length ? `${itemCountLabel(pendingAlerts.length)} para acompanhar` : 'Nenhuma pendência encontrada agora.'}</p></div></div>{pendingAlerts.length > 0 && <ul>{pendingAlerts.map((item,index)=><li key={`${item.kind}-${item.title}-${index}`}><span>{pendingIcon(item.kind)}</span><div><b>{item.title}</b><small>{item.detail}</small></div><NavLink to={item.to} aria-label={`Abrir ${item.title}`}><ChevronRight size={17}/></NavLink></li>)}</ul>}</section>
    <div className="notification-status-grid">
      <article><span><Bell size={20}/></span><div><b>Neste aparelho</b><small>{permission === 'granted' ? state(push, 'Push ativado', 'Permissão concedida; push não ativado') : permission === 'denied' ? 'Permissão bloqueada nas configurações do navegador' : permission === 'unsupported' ? 'Push indisponível neste navegador' : 'Permissão ainda não concedida'}</small>{pushMessage&&<small role={push?"status":"alert"}>{pushMessage}</small>}</div>{userId&&permission!=='unsupported'&&permission!=='denied'&&!push?<button type="button" disabled={pushWorking} onClick={()=>void enablePush()}>{pushWorking?'Ativando…':'Ativar'}</button>:<em className={push ? 'is-ok' : 'is-neutral'}>{push ? <CheckCircle2 size={17}/> : <CircleAlert size={17}/>}</em>}</article>
      <article><span><CalendarDays size={20}/></span><div><b>Agenda do TUUDO</b><small>{state(hasCalendarReminders, 'Há compromissos futuros com lembrete', 'Nenhum lembrete futuro configurado')}</small></div><em className={hasCalendarReminders ? 'is-ok' : 'is-neutral'}>{hasCalendarReminders ? <CheckCircle2 size={17}/> : <CircleAlert size={17}/>}</em></article>
      <article><span><Wallet size={20}/></span><div><b>Contas e faturas</b><small>Configure antecedência e ativação de push em Finanças.</small></div><Link to="/financas">Ajustar <ChevronRight size={16}/></Link></article>
      <article><span><Dumbbell size={20}/></span><div><b>Treinos</b><small>{!userId ? 'Entre na conta para consultar os lembretes.' : state(workoutReminder, 'Lembretes de treino ativados', 'Lembretes de treino desativados')}</small></div><Link to="/treinos?tab=profile">Ajustar <ChevronRight size={16}/></Link></article>
      <article><span><Bell size={20}/></span><div><b>Resumo diário no Telegram</b><small>{!userId ? 'Entre na conta para consultar a configuração.' : `${state(telegram, 'Chat vinculado', 'Telegram não vinculado')}${telegram && morningSummary ? ` · ${morningSummary.enabled ? `Ativo às ${String(morningSummary.hour).padStart(2,'0')}:${String(morningSummary.minute).padStart(2,'0')}` : 'Desativado'}` : ''}`}</small></div><Link to="/telegram">Ajustar <ChevronRight size={16}/></Link></article>
    </div>
    <p className="notification-center-note">A entrega fora do app depende das permissões do aparelho, da conexão e do suporte do navegador. Histórico de entrega de notificações push não está disponível; o Telegram mantém o histórico de seus panoramas na própria configuração.</p>
    <Link className="app-data-back" to="/mais">Voltar para Mais</Link>
  </section>;
}
