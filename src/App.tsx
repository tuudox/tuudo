import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { BrowserRouter, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ClipboardCheck,
  Dumbbell,
  Eye,
  EyeOff,
  House,
  MoreHorizontal,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Target,
  Wallet,
} from "lucide-react";
import "./App.css";
const FinanceScreen = lazy(() => import("./features/finance/FinanceScreen").then(m => ({ default: m.FinanceScreen })));
import { CaptureDialog } from "./components/CaptureDialog";
import { PwaStatus } from "./components/PwaStatus";
import { CalendarPanel } from "./features/calendar/CalendarPanel";
import { useGoogleCalendar } from "./features/calendar/useGoogleCalendar";
import { BrandMark, DayOverview } from "./components/DayOverview";
import { AuthProvider } from "./features/auth/AuthContext";
import { useAuth } from "./features/auth/auth-state";
import { AuthScreen } from "./features/auth/AuthScreen";
import { useTasks } from "./features/tasks/useTasks";
import { supabase } from "./lib/supabase";
import { money } from "./features/finance/finance-data";
import { AppDataScreen } from "./features/data/AppDataScreen";
import { useUiPreferences, updateUiPreferences } from "./preferences/ui-preferences";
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
  const calendar = useGoogleCalendar(auth.session?.user.id);
  const location = useLocation();
  const navigate = useNavigate();
  const preferences = useUiPreferences();
  const currentPath = location.pathname;
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  const financePage = currentPath === "/financas";
  const financeView = new URLSearchParams(location.search).get("view");
  const moreActive = ["/mais", "/metas", "/dados"].includes(currentPath) || (financePage && ["manage", "reconciliation"].includes(financeView || ""));
  const dateLabel = financePage ? "Consulta financeira" : new Intl.DateTimeFormat("pt-BR", { dateStyle: "full", timeZone: "America/Sao_Paulo" }).format(new Date());
  const { tasks, loading, busy, error, status, add, toggle, retry } = useTasks(
    auth.session?.user.id,
  );
  const [capture, setCapture] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [accountError, setAccountError] = useState("");
  const [financeBalance, setFinanceBalance] = useState<number | null>(null);
  const [financeBalanceLoading, setFinanceBalanceLoading] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const pullRef = useRef(0);
  useEffect(() => {
    let startY = 0;
    let pulling = false;
    const onStart = (event: TouchEvent) => { if (window.scrollY <= 0) { startY = event.touches[0]?.clientY || 0; pulling = true; } };
    const onMove = (event: TouchEvent) => { if (!pulling) return; const distance = Math.max(0, Math.min(96, (event.touches[0]?.clientY || 0) - startY)); if (distance > 0) { event.preventDefault(); pullRef.current = distance; setPullDistance(distance); } };
    const onEnd = () => { if (pulling && pullRef.current >= 64) window.location.reload(); pulling = false; pullRef.current = 0; setPullDistance(0); };
    window.addEventListener('touchstart', onStart, { passive: true }); window.addEventListener('touchmove', onMove, { passive: false }); window.addEventListener('touchend', onEnd, { passive: true });
    return () => { window.removeEventListener('touchstart', onStart); window.removeEventListener('touchmove', onMove); window.removeEventListener('touchend', onEnd); };
  }, []);
  useEffect(() => {
    const userId = auth.session?.user.id;
    if (!userId || !supabase) {
      setFinanceBalance(null);
      setFinanceBalanceLoading(false);
      return;
    }
    let active = true;
    setFinanceBalanceLoading(true);
    void Promise.resolve(supabase.from("finance_snapshots").select("state").eq("user_id", userId).maybeSingle())
      .then(({ data, error }) => {
        if (!active) return;
        const snapshot = data?.state as { accounts?: Array<{ currency?: string; balance?: number }> } | null;
        if (error || !snapshot || !Array.isArray(snapshot.accounts)) {
          setFinanceBalance(null);
          return;
        }
        setFinanceBalance(snapshot.accounts.reduce((sum, account) => sum + (account.currency === "BRL" && typeof account.balance === "number" && Number.isFinite(account.balance) ? account.balance : 0), 0));
      })
      .catch(() => { if (active) setFinanceBalance(null); })
      .finally(() => { if (active) setFinanceBalanceLoading(false); });
    return () => { active = false; };
  }, [auth.session?.user.id]);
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
      {!loading && !error && tasks.length === 0 && (
        <p className="empty-tasks">
          Seu espaço está livre. Use a captura rápida para guardar sua primeira
          ideia.
        </p>
      )}
      {tasks.map((t) => (
        <button
          className={"task " + (t.done ? "done" : "")}
          key={t.id}
          aria-pressed={t.done}
          disabled={busy || loading || Boolean(error)}
          onClick={() => void toggle(t)}
        >
          <span>{t.done && <Check size={14} />}</span>
          {t.title}
        </button>
      ))}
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
            <b>M</b>
            <div>
              <span className="account-email">
                {auth.session?.user.email ?? "Minha vida, em ordem"}
              </span>
              <small>Espaço pessoal</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <span>
            <span className="header-symbol">✳</span> Sua vida, por inteiro.
          </span>
          <div className="header-actions">
            <button
              type="button"
              className="icon-button value-visibility-toggle"
              aria-label={preferences.hideValues ? "Mostrar valores" : "Ocultar valores"}
              aria-pressed={preferences.hideValues}
              title={preferences.hideValues ? "Mostrar valores" : "Ocultar valores"}
              onClick={() => updateUiPreferences({ hideValues: !preferences.hideValues })}
            >{preferences.hideValues ? <EyeOff size={19}/> : <Eye size={19}/>}</button>
            <button
              className="capture"
              onClick={() => setCapture(true)}
              disabled={loading || busy || Boolean(error)}
            >
              <Plus size={18} />
              Captura rápida
            </button>
            <button
              className="capture account-exit"
              onClick={() => void leave()}
              disabled={busy || signingOut}
            >
              {auth.session ? (signingOut ? "Saindo…" : "Sair") : "Entrar"}
            </button>
          </div>
        </header>
        <main id="main" className={financePage ? "finance-main" : undefined}>
          {accountError && (
            <p role="alert" className="form-error">
              {accountError}
            </p>
          )}
          <div className="heading">
            <div>
              <span className="eyebrow">{dateLabel}</span>
              <h1>
                <Routes>
                  {modules.map((m) => (
                    <Route
                      key={m.path}
                      path={m.path}
                      element={
                        m.path === "/" ? (
                          <>
                            Seu dia.
                            <br />
                            <span>Do seu jeito.</span>
                          </>
                        ) : (
                          m.title
                        )
                      }
                    />
                  ))}
                  <Route path="/mais" element="Organizar e configurar" />
                  <Route path="/dados" element="Dados e backup" />
                  <Route path="*" element="Página não encontrada" />
                </Routes>
              </h1>
              <p>{financePage ? "Seu dinheiro, com clareza para decidir." : "Dinheiro, movimento e tempo. Tudo encontra seu lugar."}</p>
            </div>
            <span className="badge">{financePage ? "Finanças" : currentPath === "/dados" ? "Dados da sua conta" : auth.session ? "Seu espaço pessoal" : "Demonstração"}</span>
          </div>
          <Routes>
            <Route
              path="/"
              element={
                <>
                  <DayOverview pending={tasks.filter((t) => !t.done).length} demo={!auth.session} calendar={calendar} />
                  <div className="dashboard">
                    <CalendarPanel calendar={calendar} demo={!auth.session} onEnter={()=>auth.setDemo(false)}/>
                    <section className="panel today-finance">
                      <div className="panel-heading">
                        <h2>Seu dinheiro</h2>
                        <Wallet size={21} />
                      </div>
                      <p>Saldo disponível</p>
                      {financeBalanceLoading ? <p className="amount-unavailable" role="status">Consultando suas finanças…</p> : financeBalance === null ? <p className="amount-unavailable">Nenhum saldo registrado em Finanças.</p> : <strong className="amount">{money(financeBalance)}</strong>}
                      <div className="budget">
                        <span>Base do saldo</span>
                        <b>{financeBalance === null ? "Sem saldo" : "Saldo cadastrado"}</b>
                      </div>
                      <p className="budget-note">
                        O saldo reflete os valores registrados no TUUDO e pode diferir do atualizado pela instituição.
                      </p>
                      <NavLink className="text-link" to="/financas">
                        Cuidar das finanças ↗
                      </NavLink>
                    </section>
                    <section className="panel today-tasks">
                      <div className="panel-heading">
                        <h2>
                          Uma coisa de cada vez
                          <span className="section-count">
                            {tasks.filter((t) => t.done).length} de{" "}
                            {tasks.length} concluídas
                          </span>
                        </h2>
                        <button
                          className="icon-button"
                          aria-label="Adicionar tarefa"
                          onClick={() => setCapture(true)}
                        >
                          <Plus />
                        </button>
                      </div>
                      {taskList}
                    </section>
                    <section className="movement">
                      <Dumbbell size={32} />
                      <div>
                        <span className="eyebrow">Movimento</span>
                        <h3>
                          Desligue um pouco.
                          <br />
                          Mova-se um tanto.
                        </h3>
                        <p>Organize sua rotina de movimento.</p>
                      </div>
                      <NavLink to="/treinos" aria-label="Abrir treino">
                        <ArrowUpRight />
                      </NavLink>
                    </section>
                  </div>
                </>
              }
            />
            <Route
              path="/financas"
              element={<Suspense fallback={<p role="status" className="task-feedback">Abrindo Finanças…</p>}><FinanceScreen /></Suspense>}
            />
            <Route path="/mais" element={<div className="more-hub"><section className="more-destinations" aria-label="Outros módulos">
              <NavLink className="more-destination-secondary" to="/metas"><Target size={26}/><div><h2>Metas</h2><p>Acompanhe seus objetivos e próximos passos.</p></div><ArrowUpRight/></NavLink>
              <NavLink to="/agenda"><CalendarDays size={26}/><div><h2>Agenda e calendários</h2><p>Conecte sua agenda e escolha os calendários exibidos.</p></div><ArrowUpRight/></NavLink>
              <NavLink to="/financas?view=manage"><Wallet size={26}/><div><h2>Cadastros financeiros</h2><p>Gerencie as contas e os cartões do TUUDO.</p></div><ArrowUpRight/></NavLink>
              <NavLink to="/financas?view=reconciliation"><ClipboardCheck size={26}/><div><h2>Conciliação financeira</h2><p>Confira os saldos das contas com seus extratos.</p></div><ArrowUpRight/></NavLink>
              <NavLink to="/dados"><Wallet size={26}/><div><h2>Dados e backup</h2><p>Baixe ou restaure todos os dados do seu espaço.</p></div><ArrowUpRight/></NavLink>
            </section><section className="more-preferences" aria-labelledby="preferences-title"><div><span className="eyebrow">DO SEU JEITO</span><h2 id="preferences-title">Preferências</h2><p>Ajuste a aparência e a privacidade dos seus valores.</p></div><div className="preference-actions"><button type="button" className="preference-action" aria-pressed={preferences.theme === "dark"} onClick={() => updateUiPreferences({ theme: preferences.theme === "dark" ? "light" : "dark" })}>{preferences.theme === "dark" ? <Sun size={21}/> : <Moon size={21}/>}<span><b>{preferences.theme === "dark" ? "Usar modo claro" : "Ativar modo escuro"}</b><small>Aparência atual: {preferences.theme === "dark" ? "escura" : "clara"}</small></span></button><button type="button" className="preference-action" aria-pressed={preferences.hideValues} onClick={() => updateUiPreferences({ hideValues: !preferences.hideValues })}>{preferences.hideValues ? <Eye size={21}/> : <EyeOff size={21}/>}<span><b>{preferences.hideValues ? "Mostrar valores" : "Ocultar valores"}</b><small>Privacidade rápida para saldos e lançamentos</small></span></button></div></section></div>}/>
            <Route path="/dados" element={<AppDataScreen/>}/>
            <Route
              path="/agenda"
              element={
                <CalendarPanel calendar={calendar} demo={!auth.session} full onEnter={()=>auth.setDemo(false)}/>
              }
            />
            <Route
              path="/treinos"
              element={
                <section className="panel module workout">
                  <Dumbbell size={40} />
                  <span className="eyebrow">SEU MOVIMENTO</span>
                  <h2>Um passo de cada vez.</h2>
                  <p>Seus treinos e registros aparecerão aqui.</p>
                </section>
              }
            />
            <Route
              path="/metas"
              element={
                <section className="panel module goals-empty">
                  <Target />
                  <h2>Suas metas</h2>
                  <p>Nenhuma meta cadastrada.</p>
                </section>
              }
            />
            <Route
              path="/assistente"
              element={
                <section className="panel module">
                  <Sparkles size={30} />
                  <h2>Um lugar para tirar as ideias da cabeça.</h2>
                  <p>Capture uma tarefa e organize suas ideias no seu tempo.</p>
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
          <footer>TUUDO · Seu dia, com espaço para o que importa.</footer>
          <p className="status" role="status">
            {status}
          </p>
        </main>
      </div>
      {capture && (
        <CaptureDialog
          onClose={() => setCapture(false)}
          busy={busy}
          error={error}
          cloud={Boolean(auth.session)}
          onRetry={retry}
          onSave={async (title) => {
            if (await add(title)) setCapture(false);
          }}
        />
      )}
      {!capture && <button className="quick-entry-fab" type="button" aria-label="Fazer lançamento rápido" onClick={() => { navigate("/financas?view=quick"); window.dispatchEvent(new Event("tuudo:open-quick-entry")); }}><Plus size={21}/><span>Lançar</span></button>}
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
  if (auth.recovery || (!auth.session && !auth.demo)) return <AuthScreen />;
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
