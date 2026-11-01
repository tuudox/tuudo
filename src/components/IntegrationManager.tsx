import { useCallback, useEffect, useState } from 'react';
import { Bell, CalendarDays, CheckCircle2, RefreshCw, Send, Unlink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../features/auth/auth-state';
import { supabase } from '../lib/supabase';

type ConnectionState = { telegram: boolean | null; google: boolean | null; push: boolean | null };

export function IntegrationManager() {
  const auth = useAuth();
  const userId = auth.session?.user.id;
  const [state, setState] = useState<ConnectionState>({ telegram: null, google: null, push: null });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async (showLoading = true) => {
    if (!userId || !supabase) return;
    if (showLoading) setBusy(true);
    setError('');
    const [telegram, google, push] = await Promise.all([
      supabase.from('telegram_connections').select('user_id').eq('user_id', userId).maybeSingle(),
      supabase.functions.invoke('google-calendar', { body: { action: 'status' } }),
      'serviceWorker' in navigator ? navigator.serviceWorker.ready.then(registration => registration.pushManager.getSubscription()).catch(() => null) : Promise.resolve(null),
    ]);
    setState({ telegram: telegram.error ? null : Boolean(telegram.data), google: google.error ? null : Boolean((google.data as { connected?: boolean } | null)?.connected), push: Boolean(push) });
    if (telegram.error || google.error) setError('Não consegui verificar uma ou mais conexões. Tente atualizar.');
    if (showLoading) setBusy(false);
  }, [userId]);

  useEffect(() => { const timer = window.setTimeout(() => void refresh(false), 0); return () => window.clearTimeout(timer); }, [refresh]);

  async function disconnectTelegram() {
    if (!userId || !supabase || !window.confirm('Desconectar o bot Telegram desta conta?')) return;
    setBusy(true); setError(''); setMessage('');
    const [connection, codes] = await Promise.all([
      supabase.from('telegram_connections').delete().eq('user_id', userId),
      supabase.from('telegram_link_codes').delete().eq('user_id', userId),
    ]);
    setBusy(false);
    if (connection.error || codes.error) setError('Não consegui desconectar o Telegram. Tente novamente.');
    else { setState(value => ({ ...value, telegram: false })); setMessage('Telegram desconectado.'); }
  }

  async function disconnectGoogle() {
    if (!supabase || !window.confirm('Desconectar o Google Agenda desta conta?')) return;
    setBusy(true); setError(''); setMessage('');
    const { error: disconnectError } = await supabase.functions.invoke('google-calendar', { body: { action: 'disconnect' } });
    setBusy(false);
    if (disconnectError) setError('Não consegui desconectar o Google Agenda. Tente novamente.');
    else { setState(value => ({ ...value, google: false })); setMessage('Google Agenda desconectado.'); }
  }

  async function disconnectPush() {
    if (!supabase || !('serviceWorker' in navigator)) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const { error: serverError } = await supabase.functions.invoke('push-subscriptions', { body: { action: 'unsubscribe', endpoint: subscription.endpoint } });
        if (serverError) throw serverError;
        await subscription.unsubscribe();
      }
      setState(value => ({ ...value, push: false })); setMessage('Notificações push desativadas neste aparelho.');
    } catch { setError('Não consegui desativar o push neste aparelho. Tente novamente.'); }
    finally { setBusy(false); }
  }

  const label = (connected: boolean | null) => connected === null ? 'Não verificado' : connected ? 'Conectado' : 'Desconectado';
  return <section className="integration-manager" aria-labelledby="integration-manager-title">
    <div className="integration-manager-heading"><div><span className="eyebrow">PRIVACIDADE E CONEXÕES</span><h3 id="integration-manager-title">Integrações conectadas</h3><p>Confira e desconecte serviços vinculados à sua conta ou a este aparelho.</p></div><button type="button" className="capture" disabled={busy} onClick={() => void refresh()}><RefreshCw size={16}/>{busy ? 'Verificando…' : 'Atualizar'}</button></div>
    <div className="integration-manager-list">
      <article><span className="integration-icon"><Send size={18}/></span><div><b>Telegram</b><small>{label(state.telegram)} · Bot e resumos agendados</small></div>{state.telegram ? <button type="button" className="capture" disabled={busy} onClick={() => void disconnectTelegram()}><Unlink size={15}/>Desconectar</button> : <Link to="/telegram">Configurar</Link>}</article>
      <article><span className="integration-icon"><CalendarDays size={18}/></span><div><b>Google Agenda</b><small>{label(state.google)} · Leitura dos seus eventos</small></div>{state.google ? <button type="button" className="capture" disabled={busy} onClick={() => void disconnectGoogle()}><Unlink size={15}/>Desconectar</button> : <Link to="/agenda">Configurar</Link>}</article>
      <article><span className="integration-icon"><Bell size={18}/></span><div><b>Notificações deste aparelho</b><small>{label(state.push)} · Permissão: {typeof Notification === 'undefined' ? 'indisponível' : Notification.permission}</small></div>{state.push ? <button type="button" className="capture" disabled={busy} onClick={() => void disconnectPush()}><Unlink size={15}/>Desativar</button> : <Link to="/notificacoes">Configurar</Link>}</article>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}{message && <p role="status" className="integration-message"><CheckCircle2 size={16}/>{message}</p>}
    <p className="integration-manager-note">Desconectar remove o acesso do serviço à conta TUUDO. Notificações push são específicas deste aparelho.</p>
  </section>;
}
