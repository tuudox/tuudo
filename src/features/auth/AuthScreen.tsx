import { useState } from "react";
import { ArrowUpRight, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { BrandMark } from "../../components/DayOverview";
import { supabase } from "../../lib/supabase";
import { useAuth } from "./auth-state";

type Mode = "login" | "signup" | "reset" | "update";
function explain(code?: string) {
  if (code === "invalid_credentials")
    return "E-mail ou senha incorretos. Confira os dados e tente novamente.";
  if (code === "email_not_confirmed")
    return "Confirme seu e-mail antes de entrar. Confira também a pasta de spam.";
  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit"
  )
    return "Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.";
  if (code === "weak_password")
    return "Escolha uma senha mais forte, com pelo menos 8 caracteres.";
  return "Não foi possível concluir. Confira sua conexão e tente novamente.";
}
export function AuthScreen() {
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>(auth.recovery ? (auth.session ? "update" : "reset") : "login");
  const [busy, setBusy] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const titles = {
    login: "Seu espaço está aqui.",
    signup: "Abra espaço para você.",
    reset: "Vamos recuperar seu acesso.",
    update: "Uma nova senha.",
  };
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const confirmation = String(form.get("confirmation") || "");
    if ((mode === "signup" || mode === "update") && password !== confirmation) {
      setError("As senhas precisam ser iguais.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) setError(explain(error.code));
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${location.origin}/` },
        });
        if (error) setError(explain(error.code));
        else {
          setNotice(
            "Se o cadastro puder ser realizado, você receberá um e-mail para confirmar o acesso. Confira sua caixa de entrada.",
          );
          setMode("login");
        }
      } else if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${location.origin}/recuperar`,
        });
        if (error) setError(explain(error.code));
        else
          setNotice(
            "Se houver uma conta para esse e-mail, você receberá as instruções de recuperação.",
          );
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) setError(explain(error.code));
        else {
          auth.finishRecovery();
          history.replaceState(null, "", "/");
          location.assign("/");
        }
      }
    } catch {
      setError(
        "Não foi possível conectar. Confira sua internet e tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  function switchMode(next: Mode) {
    setMode(next);
    setError("");
    setNotice("");
  }
  return (
    <div className="auth-page">
      <aside className="auth-story">
        <div className="brand">
          <BrandMark />
          tuudo<b>.</b>
        </div>
        <div>
          <p>Dinheiro, movimento e tempo.</p>
          <h1>
            Uma vida inteira.
            <br />
            <span>Do seu jeito.</span>
          </h1>
          <p>Um espaço só seu para organizar o que importa.</p>
        </div>
        <BrandMark />
        <small>Seu dia, com espaço para o que importa.</small>
      </aside>
      <main className="auth-main">
        <div className="auth-form-wrap">
          <LockKeyhole size={26} strokeWidth={1.5} />
          <h2>{titles[mode]}</h2>
          <p>
            {mode === "login"
              ? "Entre para encontrar suas tarefas, de onde estiver."
              : mode === "signup"
                ? "Crie sua conta pessoal no TUUDO."
                : mode === "reset"
                  ? "Informe o e-mail da sua conta."
                  : "Escolha uma senha com pelo menos 8 caracteres."}
          </p>
          {!supabase && (
            <p role="alert" className="form-error">
              A conexão do TUUDO ainda não foi configurada. Você pode conhecer a
              demonstração.
            </p>
          )}
          {auth.error && (
            <p role="alert" className="form-error">
              {auth.error}
            </p>
          )}
          <form key={mode} onSubmit={submit}>
            {mode !== "update" && (
              <>
                <label htmlFor="email">E-mail</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  placeholder="voce@exemplo.com"
                  disabled={busy}
                />
              </>
            )}
            {mode !== "reset" && (
              <>
                <label htmlFor="password">Senha</label>
                <div className="auth-password-field">
                  <input
                    id="password"
                    name="password"
                    type={showPasswords ? "text" : "password"}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    minLength={mode === "login" ? 1 : 8}
                    maxLength={128}
                    required
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="auth-password-toggle"
                    aria-label={showPasswords ? "Ocultar senha" : "Mostrar senha"}
                    aria-pressed={showPasswords}
                    onClick={() => setShowPasswords(value => !value)}
                    disabled={busy}
                  >
                    {showPasswords ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </>
            )}
            {(mode === "signup" || mode === "update") && (
              <>
                <label htmlFor="confirmation">Repita a senha</label>
                <div className="auth-password-field">
                  <input
                    id="confirmation"
                    name="confirmation"
                    type={showPasswords ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={128}
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="auth-password-toggle"
                    aria-label={showPasswords ? "Ocultar senhas" : "Mostrar senhas"}
                    aria-pressed={showPasswords}
                    onClick={() => setShowPasswords(value => !value)}
                    disabled={busy}
                  >
                    {showPasswords ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="form-notice" role="status">
                {notice}
              </p>
            )}
            <button
              type="submit"
              className="primary"
              disabled={busy || !supabase}
            >
              {busy
                ? "Aguarde…"
                : mode === "login"
                  ? "Entrar"
                  : mode === "signup"
                    ? "Criar minha conta"
                    : mode === "reset"
                      ? "Enviar instruções"
                      : "Salvar nova senha"}
              <ArrowUpRight size={18} />
            </button>
          </form>
          {mode === "login" && (
            <>
              <button
                className="auth-link"
                onClick={() => switchMode("reset")}
                disabled={busy}
              >
                Esqueci minha senha
              </button>
              <p className="auth-signup">
                Primeira vez por aqui?{" "}
                <button onClick={() => switchMode("signup")} disabled={busy}>
                  Criar conta
                </button>
              </p>
            </>
          )}
          {mode !== "login" && mode !== "update" && (
            <button
              className="auth-link"
              onClick={() => switchMode("login")}
              disabled={busy}
            >
              Voltar para entrar
            </button>
          )}
          {mode !== "update" && (
            <div className="auth-demo">
              <span>Quer dar uma olhada primeiro?</span>
              <button
                className="capture"
                onClick={() => auth.setDemo(true)}
                disabled={busy}
              >
                Conhecer demonstração <ArrowUpRight size={16} />
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
