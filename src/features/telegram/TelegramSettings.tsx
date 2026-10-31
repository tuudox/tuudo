import { useEffect, useState } from 'react';
import { Bot, Check, Copy, Link2, Newspaper, Send, Unlink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/auth-state';
import { supabase } from '../../lib/supabase';
import './telegram.css';

type NewsDelivery = { id: string; week_start: string; send_type: string; status: string; content: string; source_links: unknown; started_at: string; sent_at: string | null };
type MorningPreference = { enabled: boolean; weekdays: number[]; delivery_hour: number; delivery_minute: number };
const defaultMorningPreference: MorningPreference = { enabled: true, weekdays: [0,1,2,3,4,5,6], delivery_hour: 7, delivery_minute: 0 };
const weekdayOptions = [{ value: 0, label: 'Dom' }, { value: 1, label: 'Seg' }, { value: 2, label: 'Ter' }, { value: 3, label: 'Qua' }, { value: 4, label: 'Qui' }, { value: 5, label: 'Sex' }, { value: 6, label: 'Sáb' }];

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
  const [newsEnabled, setNewsEnabled] = useState(false);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsHistory, setNewsHistory] = useState<NewsDelivery[]>([]);
  const [morningPreference, setMorningPreference] = useState(defaultMorningPreference);
  const [morningLoading, setMorningLoading] = useState(false);

  async function refreshNewsHistory() {
    if (!userId || !supabase) return;
    const { data } = await supabase.from('telegram_news_deliveries').select('id,week_start,send_type,status,content,source_links,started_at,sent_at').eq('user_id', userId).order('started_at', { ascending: false }).limit(8);
    if (data) setNewsHistory(data as NewsDelivery[]);
  }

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

  useEffect(() => {
    if (!userId || !supabase) return;
    let active = true;
    void supabase.from('telegram_morning_preferences').select('enabled,weekdays,delivery_hour,delivery_minute').eq('user_id', userId).maybeSingle().then(({ data, error: preferenceError }) => {
      if (!active) return;
      if (preferenceError) { setError('Não consegui carregar os horários do resumo diário. Confira sua conexão.'); return; }
      if (data) setMorningPreference({ enabled: data.enabled, weekdays: data.weekdays, delivery_hour: data.delivery_hour, delivery_minute: data.delivery_minute });
      else setMorningPreference(defaultMorningPreference);
    });
    return () => { active = false; };
  }, [userId]);

  async function saveMorningPreference(next: MorningPreference) {
    if (!userId || !supabase || !connected) return;
    setMorningLoading(true); setError(''); setMessage('');
    const { error: saveError } = await supabase.from('telegram_morning_preferences').upsert({ user_id: userId, ...next, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    setMorningLoading(false);
    if (saveError) setError('Não consegui salvar os horários do resumo diário. Tente novamente.');
    else { setMorningPreference(next); setMessage(next.enabled ? 'Resumo diário atualizado.' : 'Resumo diário desativado.'); }
  }

  useEffect(() => {
    if (!userId || !supabase) { setNewsEnabled(false); setNewsHistory([]); return; }
    let active = true;
    void Promise.all([
      supabase.from('telegram_news_preferences').select('enabled').eq('user_id', userId).maybeSingle(),
      supabase.from('telegram_news_deliveries').select('id,week_start,send_type,status,content,source_links,started_at,sent_at').eq('user_id', userId).order('started_at', { ascending: false }).limit(8),
    ]).then(([preferences, history]) => {
      if (!active) return;
      if (!preferences.error) setNewsEnabled(Boolean(preferences.data?.enabled));
      if (history.data) setNewsHistory(history.data as NewsDelivery[]);
    });
    return () => { active = false; };
  }, [userId]);

  async function updateNewsPreference(enabled: boolean) {
    if (!userId || !supabase || !connected) return;
    setNewsLoading(true); setError(''); setMessage('');
    const { error: saveError } = await supabase.from('telegram_news_preferences').upsert({ user_id: userId, enabled, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    setNewsLoading(false);
    if (saveError) setError('Não consegui atualizar a preferência de notícias. Tente novamente.');
    else { setNewsEnabled(enabled); setMessage(enabled ? 'Panorama semanal ativado para as segundas-feiras às 8h.' : 'Envios semanais desativados.'); }
  }

  async function sendNewsTest() {
    if (!supabase || !connected) return;
    setNewsLoading(true); setError(''); setMessage('');
    const { data, error: sendError } = await supabase.functions.invoke('telegram-weekly-investment-news', { body: { action: 'test' } });
    setNewsLoading(false);
    if (sendError || data?.sent !== true) { setError(data?.error === 'telegram_not_connected' ? 'Vincule o chat do Telegram antes de enviar o teste.' : 'Não consegui enviar o panorama de teste. Confira a conexão do Telegram e tente novamente.'); await refreshNewsHistory(); }
    else { setMessage(`Panorama de teste enviado ao Telegram (${data.articleCount} notícia(s) verificadas).`); await refreshNewsHistory(); }
  }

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
      {connected && <>
        <article className="telegram-panel telegram-schedule-panel">
          <div><span className="eyebrow">ROTINA DIÁRIA</span><h3>Resumo do dia</h3><p>Inclui agenda do TUUDO e Google Agenda, tarefas em aberto e avisos de contas. Horários no fuso de Brasília.</p></div>
          <label className="telegram-news-toggle"><span><b>Receber o resumo diário</b><small>Envio somente nos dias e horário escolhidos.</small></span><input type="checkbox" checked={morningPreference.enabled} disabled={morningLoading} onChange={event => void saveMorningPreference({ ...morningPreference, enabled: event.target.checked })}/></label>
          <fieldset className="telegram-schedule-days" disabled={morningLoading || !morningPreference.enabled}><legend>Dias da semana</legend><div>{weekdayOptions.map(day => <button type="button" key={day.value} aria-pressed={morningPreference.weekdays.includes(day.value)} onClick={() => { const weekdays = morningPreference.weekdays.includes(day.value) ? morningPreference.weekdays.filter(value => value !== day.value) : [...morningPreference.weekdays, day.value].sort((a,b) => a-b); if (weekdays.length) void saveMorningPreference({ ...morningPreference, weekdays }); }}>{day.label}</button>)}</div><small>Escolha ao menos um dia.</small></fieldset>
          <label className="telegram-schedule-time">Horário<select aria-label="Horário do resumo diário" value={`${morningPreference.delivery_hour}:${morningPreference.delivery_minute}`} disabled={morningLoading || !morningPreference.enabled} onChange={event => { const [hour, minute] = event.target.value.split(':').map(Number); void saveMorningPreference({ ...morningPreference, delivery_hour: hour, delivery_minute: minute }); }}>{Array.from({ length: 17 }, (_, index) => index + 6).flatMap(hour => [0,15,30,45].map(minute => <option key={`${hour}:${minute}`} value={`${hour}:${minute}`}>{String(hour).padStart(2,'0')}:{String(minute).padStart(2,'0')}</option>))}</select></label>
        </article>
        <article className="telegram-panel telegram-news-panel">
          <div className="telegram-news-heading"><span className="telegram-icon"><Newspaper size={22}/></span><div><span className="eyebrow">INVESTIMENTOS DE LONGO PRAZO</span><h3>Panorama semanal no Telegram</h3><p>Notícias da semana anterior, toda segunda-feira às 8h (horário de Brasília).</p></div></div>
          <label className="telegram-news-toggle"><span><b>Receber o panorama semanal</b><small>O envio só acontece quando esta opção estiver ativada.</small></span><input type="checkbox" checked={newsEnabled} disabled={newsLoading} onChange={event => void updateNewsPreference(event.target.checked)}/></label>
          <div className="telegram-news-actions"><button type="button" className="primary" disabled={newsLoading} onClick={() => void sendNewsTest()}><Send size={17}/>{newsLoading ? 'Enviando…' : 'Enviar panorama de teste agora'}</button><small>Busca notícias da semana anterior e testa a entrega ao chat vinculado.</small></div>
          <p className="telegram-news-source-note">A busca usa artigos públicos encontrados pelo GDELT e mantém links para as páginas das fontes. O TUUDO não recebe a tarefa semanal do ChatGPT; este é um panorama independente.</p>
        </article>
        {newsHistory.length > 0 && <article className="telegram-panel telegram-news-history"><h3>Histórico de envios</h3><div className="telegram-news-history-list">{newsHistory.map(item => {
          const sources = Array.isArray(item.source_links) ? item.source_links.filter((value): value is string => typeof value === 'string' && value.startsWith('https://')) : [];
          const status = item.status === 'sent' ? 'Enviado' : item.status === 'failed' ? 'Falhou' : 'Em andamento';
          const label = item.send_type === 'weekly' ? 'Panorama semanal' : 'Teste';
          return <details className="telegram-news-history-item" key={item.id}><summary><span><b>{label}</b><small>Semana de {new Date(`${item.week_start}T12:00:00`).toLocaleDateString('pt-BR')} · {new Date(item.sent_at || item.started_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small></span><span className={`telegram-news-status is-${item.status}`}>{status}</span></summary>{item.content && <pre>{item.content}</pre>}{sources.length > 0 && <div className="telegram-news-history-sources">{sources.map(source => <a href={source} target="_blank" rel="noreferrer" key={source}>Fonte ↗</a>)}</div>}</details>;
        })}</div></article>}
      </>}
      <article className="telegram-panel telegram-privacy"><h3>Privacidade e confirmação</h3><p>O bot funciona em conversas privadas. Antes de gravar despesas ou compromissos, ele mostra uma prévia e pede sua confirmação. O Telegram não oferece criptografia de ponta a ponta em conversas com bots; evite enviar senhas, números completos de cartão ou dados muito sensíveis.</p><p>O bot consulta apenas dados da sua conta TUUDO e pode ser desconectado a qualquer momento.</p></article>
    </>}
    {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="telegram-message" role="status">{message}</p>}
    <Link className="app-data-back" to="/mais">Voltar para Mais</Link>
  </section>;
}
