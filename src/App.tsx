import { Component, lazy, Suspense, type ComponentType, type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BrowserRouter, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ClipboardCheck,
  Dumbbell,
  Droplets,
  Eye,
  EyeOff,
  House,
  Headphones,
  Languages,
  MoreHorizontal,
  Moon,
  Plus,
  Search,
  Ship,
  Sparkles,
  Sun,
  Target,
  Wallet,
} from "lucide-react";
import "./App.css";
import { PwaStatus } from "./components/PwaStatus";
import { useGoogleCalendar } from "./features/calendar/useGoogleCalendar";
import { BrandMark } from "./components/DayOverview";
import { TodayDashboard } from "./components/TodayDashboard";
const AgendaScreen = lazy(() => import("./features/calendar/AgendaScreen").then(m => ({ default: m.AgendaScreen })));
const ShiftScheduleScreen = lazy(() => import("./features/calendar/ShiftScheduleScreen").then(m => ({ default: m.ShiftScheduleScreen })));
const OffshoreScreen = lazy(() => import("./features/offshore/OffshoreScreen").then(m => ({ default: m.OffshoreScreen })));
const PodcastScreen = lazy(() => import("./features/podcast/PodcastScreen").then(m => ({ default: m.PodcastScreen })));
import { AuthProvider } from "./features/auth/AuthContext";
import { useAuth } from "./features/auth/auth-state";
import { readFinancePendingWrites } from "./features/finance/finance-pending-writes";
import { useTasks } from "./features/tasks/useTasks";
import { readTrainingLocal } from "./features/workouts/training-cache";
import { supabase } from "./lib/supabase";

function lazyWithRecovery<T extends ComponentType<any>>(load: () => Promise<{ default: T }>, moduleName: string) {
  return lazy(async () => {
    const marker = `tuudo:module-retry:${moduleName}`;
    try {
      const module = await load();
      try { window.sessionStorage.removeItem(marker); } catch { /* storage can be unavailable in private browsing */ }
      return module;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const isChunkFailure = /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|loading chunk [\w-]+ failed|chunkloaderror/i.test(message);
      if (isChunkFailure) {
        let alreadyRetried = false;
        try {
          alreadyRetried = window.sessionStorage.getItem(marker) === "1";
          if (!alreadyRetried) window.sessionStorage.setItem(marker, "1");
        } catch { alreadyRetried = true; }
        if (!alreadyRetried) {
          let reloaded = false;
          const reload = () => { if (!reloaded) { reloaded = true; window.location.reload(); } };
          const timeout = window.setTimeout(reload, 2000);
          void navigator.serviceWorker?.getRegistration()
            .then(registration => registration?.update())
            .catch(() => {})
            .finally(() => { window.clearTimeout(timeout); reload(); });
          if (!("serviceWorker" in navigator)) reload();
        }
      }
      throw error;
    }
  });
}

function clearModuleRetryMarkers() {
  try {
    for (let index = window.sessionStorage.length - 1; index >= 0; index--) {
      const key = window.sessionStorage.key(index);
      if (key?.startsWith("tuudo:module-retry:")) window.sessionStorage.removeItem(key);
    }
  } catch { /* storage can be unavailable in private browsing */ }
}

class ModuleLoadBoundary extends Component<{ children: ReactNode; onBack: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <section className="panel module-load-error" role="alert"><h2>Esta área não carregou</h2><p>Verifique sua conexão e tente novamente. Seus dados permanecem salvos.</p><div><button type="button" className="primary" onClick={() => { clearModuleRetryMarkers(); window.location.reload(); }}>Tentar novamente</button><button type="button" className="capture" onClick={this.props.onBack}>Voltar para Hoje</button></div></section>;
  }
}

const FinanceScreen = lazyWithRecovery(() => import("./features/finance/FinanceScreen").then(m => ({ default: m.FinanceScreen })), "finance");
const WorkoutScreen = lazyWithRecovery(() => import("./features/workouts/WorkoutEntry").then(m => ({ default: m.WorkoutEntry })), "workouts");
const AppDataScreen = lazyWithRecovery(() => import("./features/data/AppDataScreen").then(m => ({ default: m.AppDataScreen })), "data");
const TelegramSettings = lazyWithRecovery(() => import("./features/telegram/TelegramSettings").then(m => ({ default: m.TelegramSettings })), "telegram");
const EnglishScreen = lazyWithRecovery(() => import("./features/english/EnglishScreen").then(m => ({ default: m.EnglishScreen })), "english");
const WaterScreen = lazyWithRecovery(() => import("./features/water/WaterScreen").then(m => ({ default: m.WaterScreen })), "water");
const CaptureDialog = lazyWithRecovery(() => import("./components/CaptureDialog").then(m => ({ default: m.CaptureDialog })), "capture");
const GlobalSearch = lazyWithRecovery(() => import("./components/GlobalSearch").then(m => ({ default: m.GlobalSearch })), "search");
const NotificationsCenter = lazyWithRecovery(() => import("./components/NotificationsCenter").then(m => ({ default: m.NotificationsCenter })), "notifications");
const SystemDiagnostics = lazyWithRecovery(() => import("./components/SystemDiagnostics").then(m => ({ default: m.SystemDiagnostics })), "diagnostics");
const AuthScreen = lazyWithRecovery(() => import("./features/auth/AuthScreen").then(m => ({ default: m.AuthScreen })), "auth");
const AccountProfileEditor = lazyWithRecovery(() => import("./features/auth/AccountProfileEditor").then(m => ({ default: m.AccountProfileEditor })), "profile");
import { useUiPreferences, updateUiPreferences, uiAccents, type UiAccent } from "./preferences/ui-preferences";
const modules = [
  { path: "/", title: "Hoje", icon: House },
  { path: "/financas", title: "Finanças", icon: Wallet },
  { path: "/treinos", title: "Treinos", icon: Dumbbell },
  { path: "/agenda", title: "Agenda", icon: CalendarDays },
  { path: "/metas", title: "Metas", icon: Target },
  { path: "/assistente", title: "Assistente", icon: Sparkles },
];
function AppContent() {
  const auth = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const agendaDate = location.pathname === '/agenda' ? new URLSearchParams(location.search).get('date') || undefined : undefined;
  const calendar = useGoogleCalendar(auth.session?.user.id, agendaDate);
  const preferences = useUiPreferences();
  const currentPath = location.pathname;
  const [offlineStatus,setOfflineStatus]=useState(()=>({online:navigator.onLine,pending:0}));
  useEffect(()=>{
    const refresh=()=>{
      let pending=0;
      const userId=auth.session?.user.id;
      if(userId){
        if(readTrainingLocal(userId)?.dirty)pending++;
        try{if(localStorage.getItem(`tuudo.finance.pending.v1.${userId}`))pending++;}catch{/* Private browsing may disable local storage. */}
        pending+=readFinancePendingWrites(userId).length;
      }
      setOfflineStatus({online:navigator.onLine,pending});
    };
    refresh();
    window.addEventListener('online',refresh);window.addEventListener('offline',refresh);window.addEventListener('storage',refresh);
    const timer=window.setInterval(refresh,5000);
    return()=>{window.removeEventListener('online',refresh);window.removeEventListener('offline',refresh);window.removeEventListener('storage',refresh);window.clearInterval(timer);};
  },[auth.session?.user.id]);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  const financePage = currentPath === "/financas";
  const financeView = new URLSearchParams(location.search).get("view");
  const moreActive = ["/mais", "/metas", "/dados", "/embarques", "/notificacoes", "/ingles", "/podcast", "/escalas", "/agua", "/telegram"].includes(currentPath) || currentPath.startsWith("/mais/") || (financePage && ["manage", "reconciliation"].includes(financeView || ""));
  const pageKicker = currentPath === "/" ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "full", timeZone: "America/Sao_Paulo" }).format(new Date(calendar.now)) : ({
    "/financas": "VISÃO FINANCEIRA",
    "/agenda": "TEMPO E COMPROMISSOS",
    "/escalas": "ROTINA E CICLOS",
    "/embarques": "TRABALHO OFFSHORE",
    "/ingles": "APRENDIZADO CONTÍNUO",
    "/podcast": "MERCADOS E ECONOMIA",
    "/agua": "HÁBITO DIÁRIO",
    "/mais/agua": "PREFERÊNCIAS DO HÁBITO",
    "/mais": "SEU ESPAÇO",
    "/metas": "TREINOS · METAS",
    "/assistente": "PRÓXIMOS PASSOS",
    "/dados": "PRIVACIDADE E CONTROLE",
    "/telegram": "INTEGRAÇÕES",
    "/notificacoes": "LEMBRETES E AVISOS",
  } as Record<string, string>)[currentPath] || "SEU ESPAÇO PESSOAL";
  const pageDescription = ({
    "/financas": "Veja o mês com clareza e escolha o próximo passo.",
    "/agenda": "Compromissos, tarefas e planos no mesmo lugar.",
    "/escalas": "Seus ciclos de trabalho e compromissos em uma visão só.",
    "/embarques": "Acompanhe seus ciclos, plataformas e certificações.",
    "/ingles": "Vocabulário para o dia a dia e preparação gradual para proficiência.",
    "/podcast": "Análises de mercado em áudio, com os pontos que merecem sua atenção.",
    "/agua": "Acompanhe seu consumo e mantenha sua rotina de hidratação.",
    "/mais/agua": "Defina uma meta e horários que respeitem sua rotina.",
    "/mais": "Módulos, preferências e ferramentas da sua conta.",
    "/metas": "Acesse objetivos e indicadores dentro do módulo Treinos.",
    "/assistente": "Organize uma ação de cada vez.",
    "/dados": "Gerencie seus dados e mantenha uma cópia segura.",
    "/telegram": "Configure como o TUUDO conversa com você.",
    "/notificacoes": "Escolha quais lembretes chegam até você.",
  } as Record<string, string>)[currentPath] || "Seu espaço para organizar o que importa.";
  const { tasks, loading, busy, error, status, add, toggle, edit, remove, retry } = useTasks(
    auth.session?.user.id,
  );
  const [capture, setCapture] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [accountError, setAccountError] = useState("");
  const [pullDistance, setPullDistance] = useState(0);
  const pullRef = useRef(0);
  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setSearchOpen(true); }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);
  useEffect(() => {
    let startY = 0;
    let pulling = false;
    const workoutSessionOpen = () => Boolean(document.querySelector('.workout-player'));
    const onStart = (event: TouchEvent) => { if (!workoutSessionOpen() && window.scrollY <= 0) { startY = event.touches[0]?.clientY || 0; pulling = true; } };
    const onMove = (event: TouchEvent) => { if (!pulling || workoutSessionOpen()) return; const distance = Math.max(0, Math.min(96, (event.touches[0]?.clientY || 0) - startY)); if (distance > 0) { event.preventDefault(); pullRef.current = distance; setPullDistance(distance); } };
    const onEnd = () => { if (pulling && !workoutSessionOpen() && pullRef.current >= 64) window.location.reload(); pulling = false; pullRef.current = 0; setPullDistance(0); };
    window.addEventListener('touchstart', onStart, { passive: true }); window.addEventListener('touchmove', onMove, { passive: false }); window.addEventListener('touchend', onEnd, { passive: true });
    return () => { window.removeEventListener('touchstart', onStart); window.removeEventListener('touchmove', onMove); window.removeEventListener('touchend', onEnd); };
  }, []);
  async function leave() {
    if (!auth.session) {
      auth.setDemo(false);
      return;
    }
    setSigningOut(true);
    setAccountError("");
    try {
      const result = await supabase!.auth.signOut({ scope: "local" });
      if (result.error)
        setAccountError("Não foi possível sair. Tente novamente.");
    } catch {
      setAccountError("Não foi possível sair. Tente novamente.");
    } finally {
      setSigningOut(false);
    }
  }
  const openTasks = tasks.filter((task) => !task.done);
  const completedTasks = tasks.filter((task) => task.done);
  const taskList = (
    <div className="tasks" aria-busy={loading || busy}>
      {loading && (
        <p className="task-feedback" role="status">
          Carregando suas tarefas…
        </p>
      )}
      {error && (
        <div className="form-error" role="alert">
          <p>{error}</p>
          <button className="capture" onClick={retry}>
            Recarregar tarefas
          </button>
        </div>
      )}
      {!loading && !error && openTasks.length === 0 && (
        <p className="empty-tasks">
          Tudo em dia. Use Nova tarefa para adicionar uma tarefa.
        </p>
      )}
      {openTasks.map((t) => (
        <button
          className="task"
          key={t.id}
          aria-pressed="false"
          disabled={busy || loading || Boolean(error)}
          onClick={() => void toggle(t)}
        >
          <span />
          {t.title}
        </button>
      ))}
      {completedTasks.length > 0 && <details className="task-history">
        <summary>Histórico de concluídas <span>{completedTasks.length}</span></summary>
        <div className="tasks">
          {completedTasks.map((t) => (
            <button className="task done" key={t.id} aria-pressed="true" disabled={busy || loading || Boolean(error)} onClick={() => void toggle(t)}>
              <span><Check size={14} /></span>
              {t.title}
            </button>
          ))}
        </div>
        <p>Toque em uma tarefa concluída para reabri-la.</p>
      </details>}
    </div>
  );
  return (
    <>
      {pullDistance > 0 && <div className="pull-refresh" role="status">{pullDistance >= 64 ? "Solte para atualizar" : "Puxe para atualizar"}</div>}
      <a className="skip" href="#main">
        Pular para conteúdo
      </a>
      <aside className="sidebar">
        <NavLink to="/" className="brand">
          <BrandMark />
          tuudo<b>.</b>
        </NavLink>
        <p className="tagline">Seu espaço pessoal</p>
        <nav aria-label="Navegação principal">
          {modules.filter(({ path }) => path !== "/metas").map(({ path, title, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === "/"} aria-current={path === "/financas" && moreActive ? false : undefined} className={({isActive}) => `${isActive && !(path === "/financas" && moreActive) ? "active " : ""}${["/metas", "/assistente"].includes(path) ? "nav-secondary" : ""}`}>
              <Icon size={21} />
              <span>{title}</span>
            </NavLink>
          ))}
          <NavLink to="/mais" className={`nav-more ${moreActive ? "active" : ""}`} aria-current={moreActive ? "page" : undefined}><MoreHorizontal size={21}/><span>Mais</span></NavLink>
        </nav>
        <div className="sidebar-bottom">
          <span className="demo-label">
            {auth.session ? "Conta pessoal" : "Modo demonstração"}
          </span>
          <p>
            Seu dia,
            <br />
            do seu jeito.
          </p>
          <div className="profile">
            <b>{auth.profileName.slice(0, 1).toLocaleUpperCase("pt-BR")}</b>
            <div>
              <span className="account-email">
                {auth.profileName}
              </span>
              <small>{auth.session?.user.email ?? "Espaço pessoal"}</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className={currentPath === "/" ? "header-home" : undefined}>
          <span>
            <span className="header-symbol">✳</span> Sua vida, por inteiro.
          </span>
          <div className="header-actions">
            {(!offlineStatus.online||offlineStatus.pending>0)&&<span className="offline-header-badge" role="status">{offlineStatus.online?`${offlineStatus.pending} alterações pendentes`:`Offline · ${offlineStatus.pending} pendentes`}</span>}
            <button type="button" className="capture global-search-trigger" aria-label="Buscar" onClick={() => setSearchOpen(true)}><Search size={17}/><span>Buscar</span><kbd>Ctrl K</kbd></button>
            <button type="button" className="icon-button theme-toggle" aria-label="Alternar tema" aria-pressed={preferences.theme === 'dark'} title={preferences.theme === 'dark' ? 'Usar modo claro' : 'Ativar modo escuro'} onClick={() => updateUiPreferences({ theme: preferences.theme === 'dark' ? 'light' : 'dark' })}>{preferences.theme === 'dark' ? <Sun size={19}/> : <Moon size={19}/>}</button>
            <button
              type="button"
              className="icon-button value-visibility-toggle"
              aria-label={preferences.hideValues ? "Mostrar valores" : "Ocultar valores"}
              aria-pressed={preferences.hideValues}
              title={preferences.hideValues ? "Mostrar valores" : "Ocultar valores"}
              onClick={() => updateUiPreferences({ hideValues: !preferences.hideValues })}
            >{preferences.hideValues ? <EyeOff size={19}/> : <Eye size={19}/>}</button>
            <button
              className="capture header-capture"
              aria-label="Nova tarefa"
              onClick={() => setCapture(true)}
              disabled={loading || busy || Boolean(error)}
            >
              <Plus size={18} />
              <span>Nova tarefa</span>
            </button>
            {currentPath === "/" && <button type="button" className="header-expense-quick" aria-label="Fazer lançamento rápido" onClick={() => { navigate("/financas?view=quick"); window.dispatchEvent(new Event("tuudo:open-quick-entry")); }}><Plus size={17}/><span>Despesa</span></button>}
            <button
              className="capture account-exit"
              onClick={() => void leave()}
              disabled={busy || signingOut}
            >
              {auth.session ? (signingOut ? "Saindo…" : "Sair") : "Entrar"}
            </button>
          </div>
        </header>
        <main id="main" className={financePage ? "finance-main" : currentPath === "/" ? "today-main" : undefined}>
          {accountError && (
            <p role="alert" className="form-error">
              {accountError}
            </p>
          )}
          <div className="heading">
            <div>
              <span className="eyebrow">{pageKicker}</span>
              <h1>
                <Routes>
                  {modules.map((m) => (
                    <Route
                      key={m.path}
                      path={m.path}
                      element={
                        m.path === "/" ? (
                          "Seu dia, em equilíbrio."
                        ) : (
                          m.title
                        )
                      }
                    />
                  ))}
                  <Route path="/mais" element="Organizar e configurar" />
                  <Route path="/dados" element="Dados e backup" />
                  <Route path="/ingles" element="Inglês" />
                  <Route path="/podcast" element="Investimentos em Foco" />
                  <Route path="/agua" element="Registro de água" />
                  <Route path="/mais/agua" element="Meta e lembretes de água" />
                  <Route path="/escalas" element="Minha escala" />
                  <Route path="/embarques" element="Embarques" />
                  <Route path="/telegram" element="Telegram" />
                  <Route path="/notificacoes" element="Notificações" />
                  <Route path="*" element="Página não encontrada" />
                </Routes>
              </h1>
              {currentPath !== "/" && <p>{pageDescription}</p>}
            </div>
            <span className="badge">{financePage ? "Finanças" : currentPath === "/dados" ? "Dados da sua conta" : auth.session ? "Seu espaço pessoal" : "Demonstração"}</span>
          </div>
          <ModuleLoadBoundary key={currentPath} onBack={() => navigate("/")}>
          <Routes>
            <Route
              path="/"
              element={
                <TodayDashboard tasks={tasks} loading={loading} error={error} taskList={taskList} calendar={calendar} demo={!auth.session} onCapture={() => setCapture(true)} onEnter={() => auth.setDemo(false)} />
              }
            />
            <Route
              path="/financas"
              element={<Suspense fallback={<p role="status" className="task-feedback">Abrindo Finanças…</p>}><FinanceScreen /></Suspense>}
            />
            <Route path="/agua" element={<Suspense fallback={<p role="status" className="task-feedback">Abrindo registro de água…</p>}><WaterScreen mode="tracking"/></Suspense>}/>
            <Route path="/mais/agua" element={<Suspense fallback={<p role="status" className="task-feedback">Abrindo configurações…</p>}><WaterScreen mode="settings"/></Suspense>}/>
            <Route path="/mais" element={<div className="more-hub"><Suspense fallback={<p role="status" className="task-feedback">Abrindo perfil…</p>}><AccountProfileEditor/></Suspense><div className="more-destinations">
              <section aria-labelledby="more-learning-title"><h2 id="more-learning-title">Aprender e acompanhar</h2>
              <NavLink to="/ingles"><Languages size={26}/><div><h2>Inglês</h2><p>Pratique inglês para sua vida e seu trabalho.</p></div><ArrowUpRight/></NavLink>
              <NavLink to="/podcast"><Headphones size={26}/><div><h2>Investimentos em Foco</h2><p>Ouça análises sobre mercados e economia.</p></div><ArrowUpRight/></NavLink>
              <NavLink className="more-destination-secondary" to="/metas"><Target size={26}/><div><h2>Metas de treino</h2><p>Subseção de Treinos para objetivos, cardio e medidas.</p></div><ArrowUpRight/></NavLink>
              <NavLink to="/mais/agua"><Droplets size={26}/><div><h2>Meta e lembretes de água</h2><p>Ajuste a meta diária e o intervalo dos avisos.</p></div><ArrowUpRight/></NavLink>
              </section><section aria-labelledby="more-offshore-title"><h2 id="more-offshore-title">Trabalho offshore</h2>
              <NavLink to="/escalas"><CalendarDays size={26}/><div><h2>Escalas pessoais</h2><p>Organize embarques, folgas e ciclos de trabalho privados.</p></div><ArrowUpRight/></NavLink>
              <NavLink to="/embarques"><Ship size={26}/><div><h2>Embarques e cursos</h2><p>Controle ciclos offshore, plataformas, cursos e vencimentos.</p></div><ArrowUpRight/></NavLink>
              </section><section aria-labelledby="more-account-title"><h2 id="more-account-title">Conta e finanças</h2>
              <NavLink to="/telegram"><Sparkles size={26}/><div><h2>TUUDO no Telegram</h2><p>Consulte informações e registre compromissos pelo chat.</p></div><ArrowUpRight/></NavLink>
              <NavLink to="/notificacoes"><CalendarDays size={26}/><div><h2>Notificações</h2><p>Revise lembretes e permissões deste aparelho.</p></div><ArrowUpRight/></NavLink>
              <NavLink to="/financas?view=manage"><Wallet size={26}/><div><h2>Cadastros financeiros</h2><p>Gerencie as contas e os cartões do TUUDO.</p></div><ArrowUpRight/></NavLink>
              <NavLink to="/financas?view=reconciliation"><ClipboardCheck size={26}/><div><h2>Conciliação financeira</h2><p>Confira os saldos das contas com seus extratos.</p></div><ArrowUpRight/></NavLink>
              <NavLink to="/financas?view=review"><ClipboardCheck size={26}/><div><h2>Revisão do mês</h2><p>Confira categorias, pendências e lançamentos recentes.</p></div><ArrowUpRight/></NavLink>
              <NavLink to="/dados"><Wallet size={26}/><div><h2>Dados e backup</h2><p>Baixe ou restaure todos os dados do seu espaço.</p></div><ArrowUpRight/></NavLink>
              </section></div><section className="more-preferences" aria-labelledby="preferences-title"><div><span className="eyebrow">DO SEU JEITO</span><h2 id="preferences-title">Preferências</h2><p>Ajuste aparência, leitura e privacidade dos seus valores.</p></div><div className="preference-actions"><button type="button" className="preference-action" aria-pressed={preferences.theme === "dark"} onClick={() => updateUiPreferences({ theme: preferences.theme === "dark" ? "light" : "dark" })}>{preferences.theme === "dark" ? <Sun size={21}/> : <Moon size={21}/>}<span><b>{preferences.theme === "dark" ? "Usar modo claro" : "Ativar modo escuro"}</b><small>Aparência atual: {preferences.theme === "dark" ? "escura" : "clara"}</small></span></button><button type="button" className="preference-action" aria-pressed={preferences.hideValues} onClick={() => updateUiPreferences({ hideValues: !preferences.hideValues })}>{preferences.hideValues ? <Eye size={21}/> : <EyeOff size={21}/>}<span><b>{preferences.hideValues ? "Mostrar valores" : "Ocultar valores"}</b><small>Privacidade para saldos e lançamentos</small></span></button><button type="button" className="preference-action" aria-pressed={preferences.largeText} onClick={() => updateUiPreferences({ largeText: !preferences.largeText })}><span aria-hidden="true" className="preference-letter">A+</span><span><b>{preferences.largeText ? "Usar texto padrão" : "Aumentar texto"}</b><small>Amplia textos definidos por escala</small></span></button><button type="button" className="preference-action" aria-pressed={preferences.highContrast} onClick={() => updateUiPreferences({ highContrast: !preferences.highContrast })}><span aria-hidden="true" className="preference-letter">◐</span><span><b>{preferences.highContrast ? "Contraste padrão" : "Aumentar contraste"}</b><small>Reforça textos, bordas e foco</small></span></button></div></section><AccentPicker preferences={preferences}/><Suspense fallback={<p role="status" className="task-feedback">Verificando o sistema…</p>}><SystemDiagnostics/></Suspense></div>}/>
            <Route path="/dados" element={<Suspense fallback={<p role="status" className="task-feedback">Abrindo dados…</p>}><AppDataScreen/></Suspense>}/>
            <Route path="/telegram" element={<Suspense fallback={<p role="status" className="task-feedback">Abrindo Telegram…</p>}><TelegramSettings/></Suspense>}/>
            <Route path="/ingles" element={<Suspense fallback={<p role="status" className="task-feedback">Abrindo Inglês…</p>}><EnglishScreen key={auth.session?.user.id||'demo'} userId={auth.session?.user.id}/></Suspense>}/>
            <Route path="/podcast" element={<Suspense fallback={<p role="status" className="task-feedback">Abrindo podcast…</p>}><PodcastScreen/></Suspense>}/>
            <Route path="/notificacoes" element={<Suspense fallback={<p role="status" className="task-feedback">Abrindo notificações…</p>}><NotificationsCenter tasks={tasks}/></Suspense>}/>
            <Route
              path="/agenda"
              element={<Suspense fallback={<p role="status" className="task-feedback">Abrindo Agenda…</p>}>
                <AgendaScreen key={auth.session?.user.id||'demo'} calendar={calendar} demo={!auth.session} userId={auth.session?.user.id} tasks={tasks} tasksLoading={loading} tasksBusy={busy} tasksError={error} onRetryTasks={retry} onToggleTask={toggle} onAddTask={add} onEditTask={edit} onDeleteTask={remove} onEnter={()=>auth.setDemo(false)} onDateChange={date=>navigate(`/agenda?date=${date}`,{replace:true})}/>
              </Suspense>}
            />
            <Route path="/escalas" element={<Suspense fallback={<p role="status" className="task-feedback">Abrindo suas escalas…</p>}><ShiftScheduleScreen key={auth.session?.user.id||'demo'} userId={auth.session?.user.id} demo={!auth.session}/></Suspense>}/>
            <Route path="/embarques" element={<Suspense fallback={<p role="status" className="task-feedback">Abrindo Embarques…</p>}><OffshoreScreen key={auth.session?.user.id||'demo'} userId={auth.session?.user.id}/></Suspense>}/>
            <Route
              path="/treinos"
              element={<Suspense fallback={<p role="status" className="task-feedback">Abrindo Treinos…</p>}><WorkoutScreen/></Suspense>}
            />
            <Route
              path="/metas"
              element={
                <section className="panel module goals-empty">
                  <Target />
                  <span className="eyebrow">TREINOS · METAS</span><h2>Metas de treino</h2>
                  <p>Esta subseção reúne seus objetivos mensuráveis, cardio e medidas, dentro do módulo Treinos.</p><NavLink className="primary" to="/treinos#workout-targets-title">Abrir metas em Treinos</NavLink>
                </section>
              }
            />
            <Route
              path="/assistente"
              element={
                <section className="panel module assistant-module">
                  <Sparkles size={30} />
                  <h2>Vamos abrir espaço.</h2>
                  <p>Uma ideia agora. Um próximo passo depois.</p>
                  <button className="primary" onClick={() => setCapture(true)}>
                    <Plus size={18} /> Capturar uma ideia
                  </button>
                  {taskList}
                </section>
              }
            />
            <Route
              path="*"
              element={<NavLink to="/">Voltar para Hoje</NavLink>}
            />
          </Routes>
          </ModuleLoadBoundary>
          <footer>TUUDO · Seu dia, com espaço para o que importa.</footer>
          <p className="status" role="status">
            {status}
          </p>
        </main>
      </div>
      {capture && (
        <Suspense fallback={<p role="status" className="task-feedback">Abrindo captura…</p>}><CaptureDialog
          onClose={() => setCapture(false)}
          busy={busy}
          error={error}
          cloud={Boolean(auth.session)}
          onRetry={retry}
          onSave={async (title) => {
            if (await add(title)) setCapture(false);
          }}
        /></Suspense>
      )}
      {searchOpen && <Suspense fallback={<p role="status" className="task-feedback">Abrindo busca…</p>}><GlobalSearch open onClose={() => setSearchOpen(false)} tasks={tasks} googleEvents={calendar.events}/></Suspense>}
      {!capture && currentPath!=="/" && currentPath!=="/treinos" && currentPath!=="/financas" && currentPath!=="/agenda" && currentPath!=="/escalas" && currentPath!=="/podcast" && <button className="quick-entry-fab" type="button" aria-label="Fazer lançamento rápido" onClick={() => { navigate("/financas?view=quick"); window.dispatchEvent(new Event("tuudo:open-quick-entry")); }}><Plus size={21}/><span>Lançar</span></button>}
      <PwaStatus />
    </>
  );
}
function AuthGate() {
  const auth = useAuth();
  if (auth.loading)
    return (
      <div className="auth-loading" role="status">
        Abrindo seu espaço…
      </div>
    );
  if (auth.recovery || (!auth.session && !auth.demo)) return <Suspense fallback={<p role="status" className="task-feedback">Abrindo acesso…</p>}><AuthScreen /></Suspense>;
  return <AppContent key={auth.session?.user.id ?? "demo"} />;
}
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
    </BrowserRouter>
  );
}

function AccentPicker({preferences}:{preferences:ReturnType<typeof useUiPreferences>}) {
  return <section className="more-preferences" aria-labelledby="accent-title"><div><span className="eyebrow">PERSONALIZAÇÃO</span><h2 id="accent-title">Cor de destaque</h2><p>Escolha uma cor para botões e indicadores. A preferência fica salva neste aparelho.</p></div><div className="preference-accent" role="group" aria-label="Cor de destaque">{Object.entries(uiAccents).map(([key,accent])=><button key={key} type="button" aria-label={accent.label} aria-pressed={preferences.accent===key} title={accent.label} style={{'--swatch':preferences.theme==='dark'?accent.dark:accent.light} as CSSProperties} onClick={()=>updateUiPreferences({accent:key as UiAccent})}><span/>{accent.label}</button>)}</div></section>;
}
