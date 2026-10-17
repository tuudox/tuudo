import { useState } from "react";
import { BrowserRouter, NavLink, Route, Routes } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Dumbbell,
  House,
  Plus,
  Sparkles,
  Target,
  Wallet,
} from "lucide-react";
import "./App.css";
import { CaptureDialog } from "./components/CaptureDialog";
import { PwaStatus } from "./components/PwaStatus";
import { BrandMark, DayOverview } from "./components/DayOverview";
import { AuthProvider } from "./features/auth/AuthContext";
import { useAuth } from "./features/auth/auth-state";
import { AuthScreen } from "./features/auth/AuthScreen";
import { useTasks } from "./features/tasks/useTasks";
import { supabase } from "./lib/supabase";
const modules = [
  { path: "/", title: "Hoje", icon: House },
  { path: "/financas", title: "Finanças", icon: Wallet },
  { path: "/treinos", title: "Treinos", icon: Dumbbell },
  { path: "/agenda", title: "Agenda", icon: CalendarDays },
  { path: "/metas", title: "Metas", icon: Target },
  { path: "/assistente", title: "Assistente", icon: Sparkles },
];
const events = [
  {
    time: "09:00",
    title: "Um tempo para planejar",
    detail: "Organizar a semana · 30 min",
    category: "PESSOAL",
  },
  {
    time: "14:00",
    title: "Revisão do projeto",
    detail: "Ideias para a próxima etapa · 1 h",
    category: "TRABALHO",
  },
  {
    time: "18:30",
    title: "Treino de força",
    detail: "Peito, ombros e tríceps · 50 min",
    category: "MOVIMENTO",
  },
];
function Timeline() {
  return (
    <div className="timeline">
      {events.map((e) => (
        <article className="event" key={e.time}>
          <time>{e.time}</time>
          <i />
          <div>
            <span className="eyebrow">{e.category}</span>
            <h3>{e.title}</h3>
            <p>{e.detail}</p>
          </div>
        </article>
      ))}
    </div>
  );
}
function AppContent() {
  const auth = useAuth();
  const { tasks, loading, busy, error, status, add, toggle, retry } = useTasks(
    auth.session?.user.id,
  );
  const [capture, setCapture] = useState(false);
  const [training, setTraining] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [accountError, setAccountError] = useState("");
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
  const finance = (
    <>
      <span className="eyebrow">SALDO DISPONÍVEL · DEMONSTRAÇÃO</span>
      <strong className="amount">R$ 8.420,50</strong>
      <div className="money-row">
        <div>
          Entradas do mês<strong>R$ 6.500,00</strong>
        </div>
        <div>
          Saídas do mês<strong>R$ 2.380,00</strong>
        </div>
      </div>
      <h3>Últimos movimentos</h3>
      {[
        ["Supermercado", "16 out · Alimentação", "− R$ 186,90"],
        ["Salário", "15 out · Trabalho", "+ R$ 6.500,00"],
        ["Café da tarde", "15 out · Alimentação", "− R$ 24,50"],
      ].map((t) => (
        <div className="transaction" key={t[0]}>
          <div>
            <b>{t[0]}</b>
            <small>{t[1]}</small>
          </div>
          <strong>{t[2]}</strong>
        </div>
      ))}
    </>
  );
  return (
    <>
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
            <NavLink key={path} to={path} end={path === "/"}>
              <Icon size={21} />
              <span>{title}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="demo-label">
            {auth.session ? "Conta pessoal" : "Modo demonstração"}
          </span>
          <p>
            A vida acontece.
            <br />
            Abra espaço.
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
        <main id="main">
          {accountError && (
            <p role="alert" className="form-error">
              {accountError}
            </p>
          )}
          {auth.session && (
            <p className="account-notice">
              Suas tarefas são salvas na sua conta. Finanças, agenda, metas e
              treinos ainda exibem exemplos.
            </p>
          )}
          <div className="heading">
            <div>
              <span className="eyebrow">Sábado, 17 de outubro de 2026</span>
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
                  <Route path="*" element="Página não encontrada" />
                </Routes>
              </h1>
              <p>Dinheiro, movimento e tempo. Tudo encontra seu lugar.</p>
            </div>
            <span className="badge">Dados fictícios</span>
          </div>
          <Routes>
            <Route
              path="/"
              element={
                <>
                  <DayOverview pending={tasks.filter((t) => !t.done).length} />
                  <div className="dashboard">
                    <section className="panel today-agenda">
                      <div className="panel-heading">
                        <h2>
                          O ritmo de hoje
                          <span className="section-count">3 compromissos</span>
                        </h2>
                        <NavLink to="/agenda">Ver agenda ↗</NavLink>
                      </div>
                      <Timeline />
                    </section>
                    <section className="panel today-finance">
                      <div className="panel-heading">
                        <h2>Seu dinheiro</h2>
                        <Wallet size={21} />
                      </div>
                      <p>Saldo disponível</p>
                      <strong className="amount">
                        <span>R$</span> 8.420<span>,50</span>
                      </strong>
                      <div className="budget">
                        <span>Orçamento do mês</span>
                        <b>48% utilizado</b>
                      </div>
                      <progress
                        value="48"
                        max="100"
                        aria-label="Orçamento utilizado"
                      />
                      <p className="budget-note">
                        Há espaço para manter seus planos.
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
              element={<section className="panel module">{finance}</section>}
            />
            <Route
              path="/agenda"
              element={
                <section className="panel module">
                  <div className="panel-heading">
                    <h2>Sábado, 17 de outubro</h2>
                    <CalendarDays />
                  </div>
                  <Timeline />
                </section>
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
