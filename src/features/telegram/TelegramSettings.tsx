import { useCallback, useEffect, useState } from 'react';
import { Bot, Check, Copy, Link2, Newspaper, Send, Unlink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/auth-state';
import { supabase } from '../../lib/supabase';
import './telegram.css';

type NewsDelivery = { id: string; week_start: string; send_type: string; status: string; content: string; source_links: unknown; started_at: string; sent_at: string | null };
type RoutineDelivery = { id: string; type: 'morning' | 'investment'; date: string; status: string; started_at: string; sent_at: string | null; error_code: string };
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
  const [checking, setChecking] = useState(true);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [newsRecord,setNewsRecord]=useState<{userId:string;enabled:boolean;history:NewsDelivery[]}|null>(null);
  const newsEnabled=newsRecord&&newsRecord.userId===userId?newsRecord.enabled:false;
  const newsHistory=newsRecord&&newsRecord.userId===userId?newsRecord.history:[];
  const [newsLoading, setNewsLoading] = useState(false);
  const [morningPreference, setMorningPreference] = useState(defaultMorningPreference);
  const [morningLoading, setMorningLoading] = useState(false);
  const [routineHistory, setRoutineHistory] = useState<RoutineDelivery[]>([]);
  const [automationRecord,setAutomationRecord]=useState<{userId:string;water:boolean;budget:boolean}|null>(null);
  const waterTelegramEnabled=connected&&automationRecord&&automationRecord.userId===userId?automationRecord.water:false;
  const budgetTelegramEnabled=connected&&automationRecord&&automationRecord.userId===userId?automationRecord.budget:false;
  const [automationLoading, setAutomationLoading] = useState(false);

  async function refreshNewsHistory() {
    if (!userId || !supabase) return;
    const { data } = await supabase.from('telegram_news_deliveries').select('id,week_start,send_type,status,content,source_links,started_at,sent_at').eq('user_id', userId).order('started_at', { ascending: false }).limit(8);
    if (data) setNewsRecord(current=>({userId,enabled:current?.userId===userId?current.enabled:false,history:data as NewsDelivery[]}));
  }

  const loadRoutineHistory = useCallback(async () => {
    if (!userId || !supabase) return null;
    const [morning, investments] = await Promise.all([
      supabase.from('morning_agenda_summary_deliveries').select('summary_date,status,started_at,sent_at,error_code').eq('user_id', userId).order('started_at', { ascending: false }).limit(20),
      supabase.from('investment_digest_deliveries').select('digest_date,status,started_at,sent_at,error_code').eq('user_id', userId).order('started_at', { ascending: false }).limit(20),
    ]);
    if (morning.error || investments.error) return null;
    return [
      ...(morning.data || []).map(item => ({ id: `morning:${item.summary_date}`, type: 'morning' as const, date: item.summary_date, status: item.status, started_at: item.started_at, sent_at: item.sent_at, error_code: item.error_code })),
      ...(investments.data || []).map(item => ({ id: `investment:${item.digest_date}`, type: 'investment' as const, date: item.digest_date, status: item.status, started_at: item.started_at, sent_at: item.sent_at, error_code: item.error_code })),
    ].sort((a, b) => b.started_at.localeCompare(a.started_at)).slice(0, 20);
  }, [userId]);

  const refreshRoutineHistory = useCallback(async () => {
    const history=await loadRoutineHistory();
    if(history)setRoutineHistory(history);
  },[loadRoutineHistory]);

  useEffect(() => {
    if (!userId || !supabase) return;
    let active = true;
    const check = async () => {
      setChecking(true);
      const { data, error: loadError } = await supabase!.from('telegram_connections').select('user_id').eq('user_id', userId).maybeSingle();
      if (!active) return;
      if (loadError) setError('Não foi possível verificar a conexão com o Telegram.');
      else { setConnected(Boolean(data)); setError(''); }
      setChecking(false);
    };
    const checkWhenVisible = () => { if (document.visibilityState === 'visible') void check(); };
    void check();
    window.addEventListener('focus', checkWhenVisible);
    document.addEventListener('visibilitychange', checkWhenVisible);
    return () => { active = false; window.removeEventListener('focus', checkWhenVisible); document.removeEventListener('visibilitychange', checkWhenVisible); };
  }, [userId]);

  useEffect(() => {
    if (!userId || !supabase || !connected) return;
    let active = true;
    void Promise.all([
      supabase.from('telegram_water_preferences').select('enabled').eq('user_id', userId).maybeSingle(),
      supabase.from('finance_notification_preferences').select('budget_telegram_enabled').eq('user_id', userId).maybeSingle(),
    ]).then(([water, budget]) => {
      if (!active) return;
      if (!water.error || !budget.error) setAutomationRecord({userId,water:!water.error&&Boolean(water.data?.enabled),budget:!budget.error&&Boolean(budget.data?.budget_telegram_enabled)});
    });
    return () => { active = false; };
  }, [userId, connected]);

  async function updateWaterTelegram(enabled: boolean) {
    if (!userId || !supabase || !connected) return;
    setAutomationLoading(true); setError(''); setMessage('');
    if (enabled) {
      const { error: defaultsError } = await supabase.from('water_preferences').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
      if (defaultsError) { setAutomationLoading(false); setError('Não consegui preparar a meta de água. Tente novamente.'); return; }
    }
    const { error: saveError } = await supabase.from('telegram_water_preferences').upsert({ user_id: userId, enabled, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    setAutomationLoading(false);
    if (saveError) setError('Não consegui atualizar os lembretes de água no Telegram.');
    else { setAutomationRecord(current=>({userId,water:enabled,budget:current?.userId===userId?current.budget:false})); setMessage(enabled ? 'Lembretes de água pelo Telegram ativados.' : 'Lembretes de água pelo Telegram desativados.'); }
  }

  async function updateBudgetTelegram(enabled: boolean) {
    if (!userId || !supabase || !connected) return;
    setAutomationLoading(true); setError(''); setMessage('');
    const { data: current } = await supabase.from('finance_notification_preferences').select('days_ahead,excluded_account_ids,excluded_card_ids,budget_alerts_enabled,budget_alert_threshold').eq('user_id', userId).maybeSingle();
    const { error: saveError } = await supabase.from('finance_notification_preferences').upsert({ user_id: userId, days_ahead: current?.days_ahead ?? 14, excluded_account_ids: current?.excluded_account_ids ?? [], excluded_card_ids: current?.excluded_card_ids ?? [], budget_alerts_enabled: current?.budget_alerts_enabled ?? false, budget_alert_threshold: current?.budget_alert_threshold ?? 80, budget_telegram_enabled: enabled }, { onConflict: 'user_id' });
    setAutomationLoading(false);
    if (saveError) setError('Não consegui atualizar os alertas de orçamento no Telegram.');
    else { setAutomationRecord(current=>({userId,water:current?.userId===userId?current.water:false,budget:enabled})); setMessage(enabled ? 'Alertas de orçamento pelo Telegram ativados.' : 'Alertas de orçamento pelo Telegram desativados.'); }
  }

  useEffect(() => {
    if(!userId)return;
    let active=true;
    void loadRoutineHistory().then(history=>{if(active&&history)setRoutineHistory(history);});
    return()=>{active=false;};
  },[userId,loadRoutineHistory]);

  async function retryRoutineDelivery(item: RoutineDelivery) {
    if (!supabase || !connected || item.status !== 'failed') return;
    setNewsLoading(true); setError(''); setMessage('');
    const functionName = item.type === 'morning' ? 'morning-agenda-summary' : 'investment-daily-digest';
    const { data, error: retryError } = await supabase.functions.invoke(functionName, { body: { action: 'retry', date: item.date } });
    setNewsLoading(false);
    if (retryError || !(data?.sent === true || Number(data?.sent) > 0)) setError('Não consegui reenviar esse resumo. Ele continua marcado como falha; tente novamente mais tarde.');
    else setMessage('Resumo reenviado ao Telegram.');
    await refreshRoutineHistory();
  }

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
    if (!userId || !supabase) return;
    let active = true;
    void Promise.all([
      supabase.from('telegram_news_preferences').select('enabled').eq('user_id', userId).maybeSingle(),
      supabase.from('telegram_news_deliveries').select('id,week_start,send_type,status,content,source_links,started_at,sent_at').eq('user_id', userId).order('started_at', { ascending: false }).limit(8),
    ]).then(([preferences, history]) => {
      if (!active) return;
      if (!preferences.error || history.data) setNewsRecord(current=>({userId,enabled:!preferences.error?Boolean(preferences.data?.enabled):current?.userId===userId?current.enabled:false,history:history.data?history.data as NewsDelivery[]:current?.userId===userId?current.history:[]}));
    });
    return () => { active = false; };
  }, [userId]);

  async function updateNewsPreference(enabled: boolean) {
    if (!userId || !supabase || !connected) return;
    setNewsLoading(true); setError(''); setMessage('');
    const { error: saveError } = await supabase.from('telegram_news_preferences').upsert({ user_id: userId, enabled, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    setNewsLoading(false);
    if (saveError) setError('Não consegui atualizar a preferência de notícias. Tente novamente.');
    else { setNewsRecord(current=>({userId,enabled,history:current?.userId===userId?current.history:[]})); setMessage(enabled ? 'Panorama semanal ativado para as segundas-feiras às 8h.' : 'Envios semanais desativados.'); }
  }

  async function sendNewsTest() {
    if (!supabase || !connected) return;
    setNewsLoading(true); setError(''); setMessage('');
    const { data, error: sendError } = await supabase.functions.invoke('telegram-weekly-investment-news', { body: { action: 'test' } });
    setNewsLoading(false);
    if (sendError || data?.sent !== true) { setError(data?.error === 'telegram_not_connected' ? 'Vincule o chat do Telegram antes de enviar o teste.' : 'Não consegui enviar o panorama de teste. Confira a conexão do Telegram e tente novamente.'); await refreshNewsHistory(); }
    else { setMessage(`Panorama de teste enviado ao Telegram (${data.articleCount} ${data.articleCount === 1 ? 'notícia verificada' : 'notícias verificadas'}).`); await refreshNewsHistory(); }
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
        <div className="telegram-status"><span className={connected ? 'telegram-status-dot is-connected' : 'telegram-status-dot'}/><div><b>{checking ? 'Verificando conexão…' : connected ? 'Conta conectada' : 'Conta ainda não conectada'}</b><small>{checking ? 'Consultando o vínculo do Telegram com segurança.' : connected ? 'Este chat privado pode consultar e registrar informações no TUUDO.' : 'A conexão usa um código temporário e exclusivo da sua conta.'}</small></div></div>
        {!checking && (connected ? <button type="button" className="telegram-secondary" disabled={busy} onClick={() => void disconnect()}><Unlink size={17}/>Desconectar Telegram</button> : <>
          <button type="button" className="primary" disabled={busy} onClick={() => void generateCode()}><Link2 size={18}/>{busy ? 'Gerando código…' : code ? 'Gerar outro código' : 'Gerar código de conexão'}</button>
          {code && <div className="telegram-code" aria-live="polite"><div><small>Envie este comando ao bot em uma conversa privada</small><code>/start {code}</code><small>O código expira em 10 minutos e só pode ser usado uma vez.</small></div><button type="button" className="icon-button" onClick={() => void copyCommand()} aria-label="Copiar comando">{copied ? <Check size={18}/> : <Copy size={18}/>}</button></div>}
          <ol className="telegram-steps"><li>Crie um bot no Telegram conversando com <b>@BotFather</b>.</li><li>Abra a conversa privada com seu bot, envie <code>/start</code> e depois vincule com o código acima.</li></ol>
          <details className="telegram-advanced"><summary>Configuração do bot (avançado)</summary><p>Para administradores: configure o token do bot nos segredos do Supabase e publique a função Telegram do TUUDO.</p></details>
        </>)}
      </article>
      {connected && <>
        <article className="telegram-panel telegram-schedule-panel">
          <div><span className="eyebrow">AVISOS E REGISTROS</span><h3>Automatizações pelo Telegram</h3><p>Use os limites e horários configurados no TUUDO. Os avisos de orçamento respeitam o percentual escolhido em Finanças → Orçamento.</p></div>
          <label className="telegram-news-toggle"><span><b>Lembretes de água</b><small>Receba lembretes nos horários da sua meta e registre 250 ml ou 500 ml com um toque.</small></span><input type="checkbox" checked={waterTelegramEnabled} disabled={automationLoading} onChange={event => void updateWaterTelegram(event.target.checked)}/></label>
          <label className="telegram-news-toggle"><span><b>Alertas de orçamento</b><small>Uma notificação quando uma categoria atingir o limite escolhido, no máximo uma vez por categoria no mês.</small></span><input type="checkbox" checked={budgetTelegramEnabled} disabled={automationLoading} onChange={event => void updateBudgetTelegram(event.target.checked)}/></label>
        </article>
        <article className="telegram-panel telegram-schedule-panel">
          <div><span className="eyebrow">ROTINA DIÁRIA</span><h3>Resumo do dia</h3><p>Inclui agenda, tarefas, contas próximas, treino sugerido e, se ativado, progresso da água com registro rápido. Horários no fuso de Brasília.</p></div>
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
        {routineHistory.length > 0 && <article className="telegram-panel telegram-news-history"><h3>Histórico dos resumos automáticos</h3><p>Últimas entregas diárias, com horário, situação e uma explicação simples para falhas.</p><div className="telegram-news-history-list">{routineHistory.map(item => {
          const status = item.status === 'sent' ? 'Enviado' : item.status === 'failed' ? 'Falhou' : 'Em andamento';
          const errorLabel = item.error_code.includes('telegram_send_') ? 'O Telegram recusou a mensagem ou estava indisponível.' : item.error_code.includes('quote') ? 'Não consegui atualizar ou registrar as cotações.' : item.error_code.includes('google') ? 'A Agenda Google não respondeu.' : item.error_code ? 'O serviço encontrou um erro temporário.' : '';
          return <details className="telegram-news-history-item" key={item.id}><summary><span><b>{item.type === 'morning' ? 'Resumo do dia' : 'Carteira de investimentos'}</b><small>{new Date(`${item.date}T12:00:00`).toLocaleDateString('pt-BR')} · {new Date(item.sent_at || item.started_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small></span><span className={`telegram-news-status is-${item.status}`}>{status}</span></summary>{item.status === 'failed' && <p className="telegram-delivery-error">{errorLabel}</p>}{item.status === 'failed' && <button className="capture" type="button" disabled={newsLoading} onClick={() => void retryRoutineDelivery(item)}>{newsLoading ? 'Reenviando…' : 'Reenviar este resumo'}</button>}</details>;
        })}</div></article>}
        {newsHistory.length > 0 && <article className="telegram-panel telegram-news-history"><h3>Histórico de envios</h3><div className="telegram-news-history-list">{newsHistory.map(item => {
          const sources = Array.isArray(item.source_links) ? item.source_links.filter((value): value is string => typeof value === 'string' && value.startsWith('https://')) : [];
          const status = item.status === 'sent' ? 'Enviado' : item.status === 'failed' ? 'Falhou' : 'Em andamento';
          const label = item.send_type === 'weekly' ? 'Panorama semanal' : 'Teste';
          return <details className="telegram-news-history-item" key={item.id}><summary><span><b>{label}</b><small>Semana de {new Date(`${item.week_start}T12:00:00`).toLocaleDateString('pt-BR')} · {new Date(item.sent_at || item.started_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small></span><span className={`telegram-news-status is-${item.status}`}>{status}</span></summary>{item.status === 'failed' && <button className="capture" type="button" disabled={newsLoading} onClick={() => void sendNewsTest()}>{newsLoading ? 'Reenviando…' : 'Reenviar panorama de teste'}</button>}{item.content && <pre>{item.content}</pre>}{sources.length > 0 && <div className="telegram-news-history-sources">{sources.map(source => <a href={source} target="_blank" rel="noreferrer" key={source}>Fonte ↗</a>)}</div>}</details>;
        })}</div></article>}
      </>}
      <article className="telegram-panel telegram-privacy"><h3>Privacidade e confirmação</h3><p>O bot funciona em conversas privadas. Antes de gravar despesas ou compromissos, ele mostra uma prévia e pede sua confirmação. O Telegram não oferece criptografia de ponta a ponta em conversas com bots; evite enviar senhas, números completos de cartão ou dados muito sensíveis.</p><p>O bot consulta apenas dados da sua conta TUUDO e pode ser desconectado a qualquer momento.</p></article>
    </>}
    {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="telegram-message" role="status">{message}</p>}
    <Link className="app-data-back" to="/mais">Voltar para Mais</Link>
  </section>;
}
