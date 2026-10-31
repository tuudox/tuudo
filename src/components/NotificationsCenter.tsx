import { useEffect, useState } from 'react';
import { Bell, CalendarDays, CheckCircle2, ChevronRight, CircleAlert, Dumbbell, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../features/auth/auth-state';
import { supabase } from '../lib/supabase';

export function NotificationsCenter() {
  const auth = useAuth();
  const userId = auth.session?.user.id;
  const [telegram, setTelegram] = useState<boolean | null>(null);
  const [hasCalendarReminders, setHasCalendarReminders] = useState<boolean | null>(null);
  const [push, setPush] = useState<boolean | null>(null);
  const [workoutReminder, setWorkoutReminder] = useState<boolean | null>(null);
  const [morningSummary, setMorningSummary] = useState<{ enabled: boolean; hour: number; minute: number } | null>(null);
  const permission = typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;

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

  const state = (enabled: boolean | null, enabledText: string, disabledText: string) => enabled === null ? 'Verificando…' : enabled ? enabledText : disabledText;
  return <section className="notifications-center" aria-labelledby="notifications-center-title">
    <header className="notifications-center-heading"><span className="eyebrow">LEMBRETES E AVISOS</span><h2 id="notifications-center-title">Central de notificações</h2><p>Veja o que está configurado e abra a área certa para ajustar cada lembrete.</p></header>
    <div className="notification-status-grid">
      <article><span><Bell size={20}/></span><div><b>Neste aparelho</b><small>{permission === 'granted' ? state(push, 'Push ativado', 'Permissão concedida; push não ativado') : permission === 'denied' ? 'Permissão bloqueada nas configurações do navegador' : permission === 'unsupported' ? 'Push indisponível neste navegador' : 'Permissão ainda não concedida'}</small></div><em className={push ? 'is-ok' : 'is-neutral'}>{push ? <CheckCircle2 size={17}/> : <CircleAlert size={17}/>}</em></article>
      <article><span><CalendarDays size={20}/></span><div><b>Agenda do TUUDO</b><small>{state(hasCalendarReminders, 'Há compromissos futuros com lembrete', 'Nenhum lembrete futuro configurado')}</small></div><em className={hasCalendarReminders ? 'is-ok' : 'is-neutral'}>{hasCalendarReminders ? <CheckCircle2 size={17}/> : <CircleAlert size={17}/>}</em></article>
      <article><span><Wallet size={20}/></span><div><b>Contas e faturas</b><small>Configure antecedência e ativação de push em Finanças.</small></div><Link to="/financas">Ajustar <ChevronRight size={16}/></Link></article>
      <article><span><Dumbbell size={20}/></span><div><b>Treinos</b><small>{!userId ? 'Entre na conta para consultar os lembretes.' : state(workoutReminder, 'Lembretes de treino ativados', 'Lembretes de treino desativados')}</small></div><Link to="/treinos?tab=profile">Ajustar <ChevronRight size={16}/></Link></article>
      <article><span><Bell size={20}/></span><div><b>Resumo diário no Telegram</b><small>{!userId ? 'Entre na conta para consultar a configuração.' : `${state(telegram, 'Chat vinculado', 'Telegram não vinculado')}${telegram && morningSummary ? ` · ${morningSummary.enabled ? `Ativo às ${String(morningSummary.hour).padStart(2,'0')}:${String(morningSummary.minute).padStart(2,'0')}` : 'Desativado'}` : ''}`}</small></div><Link to="/telegram">Ajustar <ChevronRight size={16}/></Link></article>
    </div>
    <p className="notification-center-note">A entrega fora do app depende das permissões do aparelho, da conexão e do suporte do navegador. Histórico de entrega de notificações push não está disponível; o Telegram mantém o histórico de seus panoramas na própria configuração.</p>
    <Link className="app-data-back" to="/mais">Voltar para Mais</Link>
  </section>;
}
