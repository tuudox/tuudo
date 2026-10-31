import { useCallback, useEffect, useState } from 'react';
import { Activity, Bell, CheckCircle2, Cloud, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../features/auth/auth-state';
import { supabase } from '../lib/supabase';

type Check = { label: string; state: 'ok' | 'warning' | 'unknown'; detail: string };

export function SystemDiagnostics() {
  const auth = useAuth();
  const [online, setOnline] = useState(navigator.onLine);
  const [checks, setChecks] = useState<Check[]>([]);
  const [loading, setLoading] = useState(false);
  const [checkedAt, setCheckedAt] = useState('');
  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => { window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline); };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    const next: Check[] = [{ label: 'Conexão do aparelho', state: navigator.onLine ? 'ok' : 'warning', detail: navigator.onLine ? 'O aparelho informa que está conectado.' : 'Sem conexão. Algumas ações ficam neste aparelho até reconectar.' }];
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration().catch(() => undefined);
      next.push({ label: 'Modo PWA', state: registration?.active ? 'ok' : 'warning', detail: registration?.active ? 'O modo instalado está pronto para abrir.' : 'O app ainda não confirmou um service worker ativo.' });
    } else next.push({ label: 'Modo PWA', state: 'unknown', detail: 'Este navegador não oferece suporte ao modo instalado.' });
    const notificationState = typeof Notification === 'undefined' ? 'unknown' : Notification.permission === 'granted' ? 'ok' : 'warning';
    next.push({ label: 'Notificações', state: notificationState, detail: typeof Notification === 'undefined' ? 'Indisponíveis neste navegador.' : Notification.permission === 'granted' ? 'Permissão concedida neste aparelho.' : Notification.permission === 'denied' ? 'Bloqueadas nas permissões do navegador.' : 'Permissão ainda não concedida.' });
    if (auth.session) {
      try {
        const cached = JSON.parse(localStorage.getItem(`tuudo.training.offline.v1.${auth.session.user.id}`) || 'null') as { dirty?: unknown } | null;
        const dirty = cached?.dirty === true;
        next.push({ label: 'Séries do treino', state: dirty ? 'warning' : 'ok', detail: dirty ? 'Há alterações guardadas neste aparelho aguardando sincronização.' : 'Nenhuma alteração de treino está marcada como pendente.' });
      } catch { next.push({ label: 'Séries do treino', state: 'unknown', detail: 'Não consegui ler o indicador local de sincronização.' }); }
    }
    if (!auth.session || !supabase) next.push({ label: 'Sincronização da conta', state: 'unknown', detail: 'Entre na sua conta para verificar a conexão com o TUUDO.' });
    else if (!navigator.onLine) next.push({ label: 'Sincronização da conta', state: 'warning', detail: 'Sem conexão. Os treinos guardados localmente serão enviados quando a conexão voltar.' });
    else {
      const { data, error } = await supabase.from('finance_snapshots').select('user_id').eq('user_id', auth.session.user.id).maybeSingle();
      next.push({ label: 'Sincronização da conta', state: error ? 'warning' : 'ok', detail: error ? 'Não consegui consultar sua conta agora. Tente novamente.' : data ? 'A conta TUUDO respondeu.' : 'A conta respondeu. Ainda não há dados financeiros salvos.' });
      const [telegram, google] = await Promise.all([
        supabase.from('telegram_connections').select('user_id').eq('user_id', auth.session.user.id).maybeSingle(),
        supabase.functions.invoke('google-calendar', { body: { action: 'status' } }),
      ]);
      next.push({ label: 'Telegram', state: telegram.error ? 'unknown' : telegram.data ? 'ok' : 'warning', detail: telegram.error ? 'Não consegui verificar a vinculação.' : telegram.data ? 'Chat vinculado à sua conta.' : 'Chat ainda não vinculado.' });
      const googleData = google.data as { connected?: boolean; configured?: boolean } | null;
      next.push({ label: 'Google Agenda', state: google.error || !googleData ? 'unknown' : googleData.connected ? 'ok' : 'warning', detail: google.error || !googleData ? 'Não consegui verificar a conexão.' : googleData.connected ? 'Agenda conectada à sua conta.' : googleData.configured ? 'Agenda ainda não conectada.' : 'Integração não configurada no servidor.' });
    }
    setChecks(next);
    setCheckedAt(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    setLoading(false);
  }, [auth.session]);

  useEffect(() => { const timer = window.setTimeout(() => void refresh(), 0); return () => window.clearTimeout(timer); }, [refresh, online]);
  const icon = (label: string) => label === 'Conexão do aparelho' ? (online ? <Wifi size={18}/> : <WifiOff size={18}/>) : label === 'Notificações' ? <Bell size={18}/> : label === 'Sincronização da conta' ? <Cloud size={18}/> : <Activity size={18}/>;
  return <section className="system-diagnostics" aria-labelledby="system-diagnostics-title">
    <div className="system-diagnostics-heading"><div><span className="eyebrow">AJUDA E CONFIABILIDADE</span><h2 id="system-diagnostics-title">Saúde do app</h2><p>Verifique conexão, modo instalado, notificações e acesso à conta.</p></div><button type="button" className="capture" disabled={loading} onClick={() => void refresh()}><RefreshCw size={16}/>{loading ? 'Verificando…' : 'Verificar agora'}</button></div>
    <ul aria-live="polite">{checks.map(check => <li key={check.label} className={`diagnostic-${check.state}`}><span aria-hidden="true">{icon(check.label)}</span><div><b>{check.label}</b><small>{check.detail}</small></div><strong>{check.state === 'ok' ? <><CheckCircle2 size={16}/> OK</> : check.state === 'warning' ? 'Verificar' : 'Indisponível'}</strong></li>)}</ul>
    <p className="system-diagnostics-footnote">{checkedAt ? `Última verificação às ${checkedAt}.` : ''} Os itens locais descrevem este navegador; as notificações também dependem das permissões e das regras do sistema do celular.</p>
  </section>;
}
