import { useEffect, useState } from 'react';
import { Bot, Check, Copy, Link2, Unlink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/auth-state';
import { supabase } from '../../lib/supabase';
import './telegram.css';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
async function hashCode(code: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
}
function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map(value => alphabet[value % alphabet.length]).join('');
}

export function TelegramSettings() {
  const auth = useAuth();
  const userId = auth.session?.user.id;
  const [connected, setConnected] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!userId || !supabase) return;
    let active = true;
    const check = () => void supabase!.from('telegram_connections').select('user_id').eq('user_id', userId).maybeSingle().then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError) setError('Não foi possível verificar a conexão com o Telegram.');
      else setConnected(Boolean(data));
    });
    check();
    const timer = window.setInterval(check, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [userId]);

  async function generateCode() {
    if (!userId || !supabase) return;
    setBusy(true); setError(''); setMessage(''); setCode('');
    try {
      const value = newCode();
      const codeHash = await hashCode(value);
      await supabase.from('telegram_link_codes').delete().eq('user_id', userId);
      const { error: saveError } = await supabase.from('telegram_link_codes').insert({ user_id: userId, code_hash: codeHash, expires_at: new Date(Date.now() + 10 * 60_000).toISOString() });
      if (saveError) throw saveError;
      setCode(value);
    } catch { setError('Não consegui criar o código. Confira sua conexão e tente novamente.'); }
    finally { setBusy(false); }
  }

  async function disconnect() {
    if (!userId || !supabase || !window.confirm('Desconectar o Telegram desta conta TUUDO?')) return;
    setBusy(true); setError(''); setMessage('');
    const [connectionResult, codeResult] = await Promise.all([
      supabase.from('telegram_connections').delete().eq('user_id', userId),
      supabase.from('telegram_link_codes').delete().eq('user_id', userId),
    ]);
    setBusy(false);
    if (connectionResult.error || codeResult.error) setError('Não foi possível desconectar agora. Tente novamente.');
    else { setConnected(false); setCode(''); setMessage('Telegram desconectado.'); }
  }

  async function copyCommand() {
    await navigator.clipboard.writeText(`/start ${code}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return <section className="telegram-settings" aria-labelledby="telegram-title">
    <div className="telegram-hero"><span className="telegram-icon"><Bot size={24}/></span><div><span className="eyebrow">ACESSO PELO TELEGRAM</span><h2 id="telegram-title">Seu TUUDO no Telegram</h2><p>Consulte sua agenda e informações financeiras, registre despesas e marque compromissos pelo chat.</p></div></div>
    {!auth.session ? <article className="telegram-panel"><h3>Entre na sua conta</h3><p>O Telegram precisa ser vinculado ao seu espaço pessoal para proteger seus dados.</p><button className="primary" onClick={() => auth.setDemo(false)}>Entrar na conta</button></article> : <>
      <article className="telegram-panel" aria-live="polite">
        <div className="telegram-status"><span className={connected ? 'telegram-status-dot is-connected' : 'telegram-status-dot'}/><div><b>{connected ? 'Conta conectada' : 'Conta ainda não conectada'}</b><small>{connected ? 'Este chat privado pode consultar e registrar informações no TUUDO.' : 'A conexão usa um código temporário e exclusivo da sua conta.'}</small></div></div>
        {connected ? <button type="button" className="telegram-secondary" disabled={busy} onClick={() => void disconnect()}><Unlink size={17}/>Desconectar Telegram</button> : <>
          <button type="button" className="primary" disabled={busy} onClick={() => void generateCode()}><Link2 size={18}/>{busy ? 'Gerando código…' : code ? 'Gerar outro código' : 'Gerar código de conexão'}</button>
          {code && <div className="telegram-code" aria-live="polite"><div><small>Envie este comando ao bot em uma conversa privada</small><code>/start {code}</code><small>O código expira em 10 minutos e só pode ser usado uma vez.</small></div><button type="button" className="icon-button" onClick={() => void copyCommand()} aria-label="Copiar comando">{copied ? <Check size={18}/> : <Copy size={18}/>}</button></div>}
          <ol className="telegram-steps"><li>Crie um bot no Telegram conversando com <b>@BotFather</b>.</li><li>Configure o token do bot nos segredos do Supabase e publique a função Telegram do TUUDO.</li><li>Abra a conversa privada com seu bot, envie <code>/start</code> e depois vincule com o código acima.</li></ol>
        </>}
      </article>
      <article className="telegram-panel telegram-privacy"><h3>Privacidade e confirmação</h3><p>O bot funciona em conversas privadas. Antes de gravar despesas ou compromissos, ele mostra uma prévia e pede sua confirmação. O Telegram não oferece criptografia de ponta a ponta em conversas com bots; evite enviar senhas, números completos de cartão ou dados muito sensíveis.</p><p>O bot consulta apenas dados da sua conta TUUDO e pode ser desconectado a qualquer momento.</p></article>
    </>}
    {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="telegram-message" role="status">{message}</p>}
    <Link className="app-data-back" to="/mais">Voltar para Mais</Link>
  </section>;
}
