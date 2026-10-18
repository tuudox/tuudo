import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { BrowserRouter, NavLink, Route, Routes, useLocation } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Dumbbell,
  House,
  MoreHorizontal,
  Plus,
  Sparkles,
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
  const currentPath = useLocation().pathname;
  const financePage = currentPath === "/financas";
  const moreActive = ["/mais", "/metas", "/assistente"].includes(currentPath);
  const dateLabel = financePage ? "Consulta financeira" : auth.session && ["/","/agenda"].includes(currentPath)
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "full", timeZone: "America/Sao_Paulo" }).format(new Date(calendar.date+'T12:00:00Z'))
    : "Demonstração · 17 de outubro de 2026";
  const { tasks, loading, busy, error, status, add, toggle, retry } = useTasks(
    auth.session?.user.id,
  );
  const [capture, setCapture] = useState(false);
  const [training, setTraining] = useState(false);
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
          {modules.map(({ path, title, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === "/"} className={({isActive}) => `${isActive ? "active " : ""}${["/metas", "/assistente"].includes(path) ? "nav-secondary" : ""}`}>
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
          {auth.session && !financePage && (
            <p className="account-notice">
              Suas tarefas são salvas na sua conta. Finanças abre backups locais; metas e
              treinos ainda exibem exemplos. Conecte o Google para consultar sua agenda.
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
                  <Route path="/mais" element="Mais do seu espaço" />
                  <Route path="*" element="Página não encontrada" />
                </Routes>
              </h1>
              <p>{financePage ? "Seu dinheiro, com clareza para decidir." : "Dinheiro, movimento e tempo. Tudo encontra seu lugar."}</p>
            </div>
            <span className="badge">{financePage ? "Prévia financeira" : auth.session ? "Seu espaço · módulos em prévia" : "Dados fictícios"}</span>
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
                      {financeBalanceLoading ? <p className="amount-unavailable" role="status">Consultando seu backup…</p> : financeBalance === null ? <p className="amount-unavailable">Abra um backup financeiro em Finanças para ver os saldos cadastrados.</p> : <strong className="amount">{money(financeBalance)}</strong>}
                      <div className="budget">
                        <span>Base do saldo</span>
                        <b>{financeBalance === null ? "Sem backup" : "Backup financeiro"}</b>
                      </div>
                      <p className="budget-note">
                        Valores informados no backup; não são atualizados automaticamente pelo banco.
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
                        <p>Treino A · 18:30 · 50 min</p>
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
            <Route path="/mais" element={<section className="more-destinations" aria-label="Outros módulos"><NavLink to="/metas"><Target size={26}/><div><h2>Metas</h2><p>Acompanhe seus objetivos e próximos passos.</p></div><ArrowUpRight/></NavLink><NavLink to="/assistente"><Sparkles size={26}/><div><h2>Assistente</h2><p>Guarde ideias e organize suas tarefas.</p></div><ArrowUpRight/></NavLink></section>}/>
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
                  <span className="eyebrow">TREINO A · FORÇA</span>
                  <h2>Um passo de cada vez.</h2>
                  <p>
                    Peito, ombros e tríceps
                    <br />6 exercícios · cerca de 50 minutos
                  </p>
                  <button
                    className="primary"
                    onClick={() => setTraining(!training)}
                  >
                    {training ? "Encerrar demonstração" : "Começar treino"}{" "}
                    <ArrowUpRight size={18} />
                  </button>
                  {training && (
                    <div className="session" role="status">
                      <b>Sessão demonstrativa iniciada</b>
                      <p>Supino reto · 3 séries de 12 repetições</p>
                      <p>
                        O registro de séries será implementado na etapa de
                        treinos.
                      </p>
                    </div>
                  )}
                </section>
              }
            />
            <Route
              path="/metas"
              element={
                <div className="goals">
                  {[
                    {
                      title: "Reserva de tranquilidade",
                      detail: "R$ 6.000 de R$ 10.000",
                      value: 60,
                    },
                    {
                      title: "Movimento na rotina",
                      detail: "8 de 12 treinos no mês",
                      value: 67,
                    },
                    {
                      title: "Mais histórias para ler",
                      detail: "3 de 6 livros no ano",
                      value: 50,
                    },
                  ].map((g) => (
                    <article className="panel goal" key={g.title}>
                      <Target />
                      <h2>{g.title}</h2>
                      <p>{g.detail}</p>
                      <progress
                        value={g.value}
                        max="100"
                        aria-label={g.title}
                      />
                      <small>{g.value}% do caminho</small>
                    </article>
                  ))}
                </div>
              }
            />
            <Route
              path="/assistente"
              element={
                <section className="panel module">
                  <Sparkles size={30} />
                  <h2>Um lugar para tirar as ideias da cabeça.</h2>
                  <p>
                    Capture uma tarefa e volte a ela no seu tempo. Esta
                    demonstração organiza sua lista sem IA.
                  </p>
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
