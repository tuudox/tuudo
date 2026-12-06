import { useRef, useState } from 'react';
import { Download, FileUp, RefreshCw, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/auth-state';
import { supabase } from '../../lib/supabase';
import { parseAppBackup, type AppBackup, type BackupAgendaEvent, type BackupEnglishStudy, type BackupOffshoreTracking, type BackupShiftPlanner, type BackupTrainingPlan, type BackupWaterIntake, type BackupWaterPreference } from './backup';
import type { FinanceData } from '../finance/finance-data';
import type { Database } from '../../lib/database.types';
import { defaultDueAlertPreferences } from '../finance/due-alert-preferences';
import { SystemDiagnostics } from '../../components/SystemDiagnostics';
import { IntegrationManager } from '../../components/IntegrationManager';
import './data.css';

const MAX_FILE_SIZE = 20 * 1024 * 1024;

export function AppDataScreen() {
  const auth = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [working, setWorking] = useState(false);
  const [backup, setBackup] = useState<AppBackup | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [reloadReady, setReloadReady] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

  async function download(): Promise<boolean> {
    if (!supabase || !auth.session) return false;
    setWorking(true); setError(''); setMessage('');
    try {
      const userId = auth.session.user.id;
      type TaskRow = Pick<Database['public']['Tables']['tasks']['Row'], 'id' | 'title' | 'done' | 'version' | 'created_at' | 'updated_at'>;
      type BudgetRow = Pick<Database['public']['Tables']['category_budgets']['Row'], 'id' | 'month' | 'currency' | 'category' | 'limit_cents' | 'created_at' | 'updated_at'>;
      const [tasks, budgets, financeResult, preferencesResult, trainingResult, agendaResult, offshoreResult, waterPreferencesResult, waterIntakesResult, shiftPlannerResult, englishStudyResult] = await Promise.all([
        (async () => {
          const rows: TaskRow[] = [];
          for (let offset = 0; offset < 50000; offset += 1000) {
            const { data, error } = await supabase.from('tasks').select('id,title,done,version,created_at,updated_at').eq('user_id', userId).order('created_at').range(offset, offset + 999);
            if (error) throw error;
            const page = data ?? []; rows.push(...page);
            if (page.length < 1000) return rows;
          }
          throw new Error('O número de tarefas ultrapassa o limite de uma cópia completa.');
        })(),
        (async () => {
          const rows: BudgetRow[] = [];
          for (let offset = 0; offset < 50000; offset += 1000) {
            const { data, error } = await supabase.from('category_budgets').select('id,month,currency,category,limit_cents,created_at,updated_at').eq('user_id', userId).order('month').range(offset, offset + 999);
            if (error) throw error;
            const page = data ?? []; rows.push(...page);
            if (page.length < 1000) return rows;
          }
          throw new Error('O número de limites ultrapassa o limite de uma cópia completa.');
        })(),
        supabase.from('finance_snapshots').select('schema_version,state,updated_at').eq('user_id', userId).maybeSingle(),
        supabase.from('finance_notification_preferences').select('days_ahead,excluded_account_ids,excluded_card_ids,budget_alerts_enabled,budget_alert_threshold,budget_telegram_enabled,updated_at').eq('user_id', userId).maybeSingle(),
        supabase.from('training_plans').select('id,schema_version,state,created_at,updated_at').eq('user_id', userId).maybeSingle(),
        supabase.from('agenda_events').select('id,title,notes,starts_at,duration_minutes,reminder_minutes,created_at,updated_at').eq('user_id',userId).order('starts_at'),
        supabase.from('offshore_tracking').select('schema_version,state,updated_at').eq('user_id',userId).maybeSingle(),
        supabase.from('water_preferences').select('enabled,target_ml,interval_minutes,start_time,end_time,updated_at').eq('user_id',userId).maybeSingle(),
        supabase.from('water_intakes').select('id,amount_ml,consumed_at,created_at').eq('user_id',userId).order('consumed_at'),
        supabase.from('shift_planner_state').select('state,updated_at').eq('user_id',userId).maybeSingle(),
        supabase.from('english_study').select('schema_version,state,updated_at').eq('user_id',userId).maybeSingle(),
      ]);
      if (financeResult.error || preferencesResult.error || trainingResult.error || agendaResult.error || offshoreResult.error || waterPreferencesResult.error || waterIntakesResult.error || shiftPlannerResult.error || englishStudyResult.error) throw new Error('Não foi possível reunir todos os dados. Tente novamente.');
      const preferences = preferencesResult.data ?? {
        days_ahead: defaultDueAlertPreferences.daysAhead,
        excluded_account_ids: defaultDueAlertPreferences.excludedAccountIds,
        excluded_card_ids: defaultDueAlertPreferences.excludedCardIds,
        budget_alerts_enabled: false,
        budget_alert_threshold: 80,
        budget_telegram_enabled: false,
        updated_at: new Date().toISOString(),
      };
      const payload: AppBackup = {
        format: 'tuudo.app.backup', version: 1, exported_at: new Date().toISOString(),
        tables: {
          tasks: tasks.map(({ id, title, done, version, created_at, updated_at }) => ({ id, title, done, version, created_at, updated_at })),
          category_budgets: budgets.map(({ id, month, currency, category, limit_cents, created_at, updated_at }) => ({ id, month, currency: currency as 'BRL' | 'USD', category, limit_cents, created_at, updated_at })),
          finance_snapshot: financeResult.data ? {
            schema_version: 1,
            state: financeResult.data.state as FinanceData,
            updated_at: financeResult.data.updated_at,
          } : null,
          finance_notification_preferences: {
            days_ahead: preferences.days_ahead as 3 | 7 | 14 | 30,
            excluded_account_ids: preferences.excluded_account_ids,
            excluded_card_ids: preferences.excluded_card_ids,
            budget_alerts_enabled: preferences.budget_alerts_enabled,
            budget_alert_threshold: preferences.budget_alert_threshold as 80 | 90 | 100,
            budget_telegram_enabled: preferences.budget_telegram_enabled,
            updated_at: preferences.updated_at,
          },
          training_plans: trainingResult.data ? [{id:trainingResult.data.id,schema_version:1,state:trainingResult.data.state as BackupTrainingPlan['state'],created_at:trainingResult.data.created_at,updated_at:trainingResult.data.updated_at}] : [],
          agenda_events: (agendaResult.data||[]) as BackupAgendaEvent[],
          offshore_snapshot: offshoreResult.data ? { schema_version: 1, state: offshoreResult.data.state as BackupOffshoreTracking['state'], updated_at: offshoreResult.data.updated_at } : null,
          water_preferences:waterPreferencesResult.data?{enabled:waterPreferencesResult.data.enabled,target_ml:waterPreferencesResult.data.target_ml,interval_minutes:waterPreferencesResult.data.interval_minutes,start_time:waterPreferencesResult.data.start_time,end_time:waterPreferencesResult.data.end_time,updated_at:waterPreferencesResult.data.updated_at} as BackupWaterPreference:null,
          water_intakes:(waterIntakesResult.data||[]) as BackupWaterIntake[],
          shift_planner_state:shiftPlannerResult.data?{state:shiftPlannerResult.data.state as BackupShiftPlanner['state'],updated_at:shiftPlannerResult.data.updated_at}:null,
          english_study:englishStudyResult.data?{schema_version:1,state:englishStudyResult.data.state as BackupEnglishStudy['state'],updated_at:englishStudyResult.data.updated_at}:null,
        },
      };
      const stamp = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).replace(/[: ]/g, '-');
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = `tuudo-backup-${stamp}.json`; anchor.click();
      URL.revokeObjectURL(url);
      const offshore = payload.tables.offshore_snapshot?.state;
      setMessage(`Cópia completa criada com ${payload.tables.tasks.length} tarefas, ${payload.tables.agenda_events.length} compromissos da Agenda, ${offshore?.cycles.length || 0} ciclos de embarque e ${offshore?.courses.length || 0} cursos, ${payload.tables.shift_planner_state?.state.rules.length||0} regras de escala, progresso do módulo de inglês, ${payload.tables.category_budgets.length} limites, ${payload.tables.water_intakes?.length||0} registros de água, ${payload.tables.training_plans.length ? 'perfil e planejamento de treinos' : 'sem planejamento de treinos'}, preferências de lembretes e ${payload.tables.finance_snapshot ? 'dados financeiros' : 'sem base financeira'}.`);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível criar o arquivo.');
      return false;
    } finally { setWorking(false); }
  }

  async function deleteAccount() {
    if (!supabase || !auth.session || deleteConfirmation !== 'EXCLUIR') return;
    setWorking(true); setError(''); setMessage('');
    try {
      const { data: google, error: googleStatusError } = await supabase.functions.invoke('google-calendar', { body: { action: 'status' } });
      if (googleStatusError) throw new Error('Não foi possível verificar a conexão Google antes da exclusão. Tente novamente.');
      if (google?.connected) {
        const { error: googleDisconnectError } = await supabase.functions.invoke('google-calendar', { body: { action: 'disconnect' } });
        if (googleDisconnectError) throw new Error('Não consegui revogar a conexão Google. Desconecte-a em Agenda e tente excluir a conta novamente.');
      }
      const { error: deleteError } = await supabase.functions.invoke('delete-account', { body: { confirmation: 'EXCLUIR' } });
      if (deleteError) throw new Error('Não foi possível excluir a conta. Sua sessão ainda está ativa e seus dados não foram alterados.');
      try {
        localStorage.removeItem(`tuudo.training.offline.v1.${auth.session.user.id}`);
        localStorage.removeItem(`tuudo.english.study.v1.${auth.session.user.id}`);
        localStorage.removeItem(`tuudo.due-alert-preferences.v1:${auth.session.user.id}`);
        localStorage.removeItem(`tuudo.google.calendar.token.${auth.session.user.id}`);
        localStorage.removeItem('tuudo.profile-name.v1');
      } catch { /* Cloud deletion already completed; local cache cleanup is best effort. */ }
      await supabase.auth.signOut({ scope: 'local' });
      setMessage('A conta e os dados vinculados foram excluídos.');
      setDeleteOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível excluir a conta. Tente novamente.');
    } finally { setWorking(false); }
  }

  async function readFile(file?: File) {
    if (!file) return;
    setError(''); setMessage(''); setBackup(null);
    try {
      if (file.size > MAX_FILE_SIZE) throw new Error('Escolha um arquivo de até 20 MB.');
      setBackup(parseAppBackup(await file.text()));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível ler o arquivo.');
    } finally { if (input.current) input.current.value = ''; }
  }

  async function restore() {
    if (!backup || !supabase || !auth.session) return;
    if (!window.confirm('Antes de restaurar, o TUUDO vai baixar uma cópia de segurança dos dados atuais. Depois disso, a restauração substituirá tarefas, compromissos, escalas, embarques e cursos, progresso do módulo de inglês, orçamentos, preferências, treinos e dados financeiros. Deseja continuar?')) return;
    setWorking(true); setError(''); setMessage('');
    try {
      const safetyCopyCreated = await download();
      if (!safetyCopyCreated) throw new Error('Não consegui baixar a cópia dos dados atuais. A restauração foi cancelada e nenhum dado foi substituído.');
      if (!window.confirm('Confira se a cópia de segurança foi salva na pasta Downloads. Só continue depois de confirmar que o arquivo está lá; se não encontrou, cancele a restauração e baixe outra cópia.')) return;
      setWorking(true); setError('');
      const { error: restoreError } = await supabase.rpc('restore_tuudo_app_backup', {
        p_backup: backup as unknown as import('../../lib/database.types').Json,
        p_budget_alerts_enabled: backup.tables.finance_notification_preferences.budget_alerts_enabled,
        p_budget_alert_threshold: backup.tables.finance_notification_preferences.budget_alert_threshold,
        p_budget_telegram_enabled: backup.tables.finance_notification_preferences.budget_telegram_enabled,
      });
      if (restoreError) throw restoreError;
      setBackup(null);
      setMessage('Todos os dados do arquivo foram restaurados para esta conta. Recarregue para atualizar as telas.');
      setReloadReady(true);
    } catch {
      setError('A restauração não foi concluída. Os dados anteriores foram preservados. Confira se o app está atualizado e tente novamente.');
    } finally { setWorking(false); }
  }

  return <section className="app-data-screen" aria-labelledby="app-data-title">
    <div className="app-data-hero"><div><span className="eyebrow">SEU ESPAÇO TUUDO</span><h2 id="app-data-title">Dados e backup</h2><p>Guarde uma cópia de todos os dados do TUUDO salvos na sua conta ou restaure-os a partir de um arquivo.</p></div><ShieldCheck size={38} aria-hidden="true"/></div>
    {!auth.session ? <div className="app-data-panel"><h3>Entre na sua conta para continuar</h3><p>O arquivo reúne os dados pessoais salvos no seu espaço TUUDO.</p><button className="primary" onClick={() => auth.setDemo(false)}>Entrar na conta</button></div> : <>
      <div className="app-data-grid">
        <article className="app-data-panel"><span className="eyebrow">CRIAR CÓPIA</span><h3>Baixar todos os dados</h3><p>Inclui tarefas, agenda, escalas pessoais, embarques e cursos, progresso do inglês, orçamento por categoria, perfil e planejamento de treinos, preferências de lembretes e tudo que está salvo em Finanças: contas, lançamentos, cartões, faturas, extratos conciliados, investimentos e câmbio.</p><button className="primary" disabled={working} onClick={() => void download()}><Download size={18}/>{working ? 'Preparando…' : 'Baixar arquivo completo'}</button></article>
        <article className="app-data-panel"><span className="eyebrow">RESTAURAR CÓPIA</span><h3>Importar arquivo</h3><p>O arquivo será conferido antes de qualquer alteração. A restauração substitui os dados atuais da conta.</p><input ref={input} className="app-data-file" type="file" accept=".json,application/json" aria-label="Selecionar arquivo de dados TUUDO" onChange={event => void readFile(event.target.files?.[0])}/><button className="capture" disabled={working} onClick={() => input.current?.click()}><FileUp size={18}/>Selecionar arquivo</button></article>
      </div>
      {backup && <section className="app-data-preview" aria-live="polite"><h3>Arquivo conferido</h3><p>Exportado em {new Date(backup.exported_at).toLocaleString('pt-BR')} · {backup.tables.tasks.length} tarefas · {backup.tables.agenda_events.length} compromissos da Agenda · {backup.tables.shift_planner_state?.state.rules.length||0} regras de escala · progresso do inglês {backup.tables.english_study?'incluído':'não encontrado'} · {backup.tables.offshore_snapshot?.state.cycles.length || 0} ciclos de embarque e {backup.tables.offshore_snapshot?.state.courses.length || 0} cursos · {backup.tables.category_budgets.length} limites de orçamento · {backup.tables.training_plans.length ? 'perfil e planejamento de treinos incluídos' : 'sem planejamento de treinos'} · lembretes configurados para {backup.tables.finance_notification_preferences.days_ahead} dias · {backup.tables.finance_snapshot ? 'dados financeiros incluídos' : 'sem dados financeiros'}.</p><button className="primary" disabled={working} onClick={() => void restore()}><RefreshCw size={17}/>{working ? 'Restaurando…' : 'Restaurar todos os dados'}</button></section>}
      {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="app-data-message" role="status">{message} {reloadReady && <button className="finance-link" onClick={() => window.location.reload()}>Atualizar agora</button>}</p>}
    <details className="app-data-scope"><summary>O que entra no arquivo</summary><p>O arquivo reúne os dados salvos na sua conta: tarefas, compromissos criados na Agenda do TUUDO, escalas e regras recorrentes, embarques, cursos, progresso do módulo de inglês, horas extras, orçamentos por categoria, perfil e planejamento de treinos, dados financeiros e preferências dos lembretes. Não inclui o timer de cardio em andamento, dados de demonstração, senha, sessão, credenciais de conexão, assinatura de notificações deste dispositivo ou eventos consultados diretamente no Google Agenda; essas conexões devem ser autorizadas neste dispositivo.</p></details>
      <IntegrationManager/>
    <section className="app-data-delete"><div><span className="eyebrow">AÇÃO PERMANENTE</span><h3>Excluir minha conta e meus dados</h3><p>Remove a conta de acesso e os dados associados ao TUUDO. Baixe uma cópia antes. Esta ação não pode ser desfeita.</p></div>{!deleteOpen ? <button type="button" className="app-data-delete-button" onClick={() => { setDeleteOpen(true); setDeleteConfirmation(''); }}>Excluir minha conta</button> : <div className="app-data-delete-confirm"><label>Digite <b>EXCLUIR</b> para confirmar<input value={deleteConfirmation} onChange={event => setDeleteConfirmation(event.target.value)} autoComplete="off"/></label><div><button type="button" className="capture" disabled={working} onClick={() => setDeleteOpen(false)}>Cancelar</button><button type="button" className="app-data-delete-button" disabled={working || deleteConfirmation !== 'EXCLUIR'} onClick={() => void deleteAccount()}>{working ? 'Excluindo…' : 'Confirmar exclusão'}</button></div></div>}</section>
    <SystemDiagnostics/>
    </>}
    <Link className="app-data-back" to="/mais">Voltar para Mais</Link>
  </section>;
}
