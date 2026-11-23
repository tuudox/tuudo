import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";

import { AuthContext } from "./auth-state";
const sessionRestoreLimitMs = 8_000;
const profileNameKey = "tuudo.profile-name.v1";
function readSavedProfileName() {
  try { return localStorage.getItem(profileNameKey)?.trim() || ""; } catch { return ""; }
}
function nameFromSession(next: Session | null) {
  const metadata = (next?.user.user_metadata || {}) as Record<string, unknown>;
  const name = [metadata.full_name, metadata.name, metadata.display_name, metadata.fullName].find(value => typeof value === "string" && value.trim());
  return typeof name === "string" ? name.trim() : next?.user.email?.split("@")[0] || "";
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [recovery, setRecovery] = useState(location.pathname === "/recuperar");
  const [error, setError] = useState("");
  const [profileName, setProfileName] = useState(() => readSavedProfileName());
  const [demo, updateDemo] = useState(() => {
    try {
      return sessionStorage.getItem("tuudo.demo") === "true";
    } catch {
      return false;
    }
  });
  function setDemo(value: boolean) {
    updateDemo(value);
    try {
      sessionStorage.setItem("tuudo.demo", String(value));
    } catch {
      /* Session preference is optional. */
    }
  }
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    let sessionEventReceived = false;
    const restoreTimer = window.setTimeout(() => {
      setError("A sessão demorou para responder. Você já pode tentar entrar novamente.");
      setLoading(false);
    }, sessionRestoreLimitMs);
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, next) => {
      if (!active) return;
      if (event === "INITIAL_SESSION" && (!next || sessionEventReceived)) return;
      sessionEventReceived = true;
      window.clearTimeout(restoreTimer);
      setSession(next);
      setProfileName(nameFromSession(next) || readSavedProfileName());
      setError("");
      setLoading(false);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_IN") setDemo(false);
      if (event === "SIGNED_OUT") {
        setRecovery(false);
        setDemo(false);
      }
    });
    void supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!active || sessionEventReceived) return;
        window.clearTimeout(restoreTimer);
        setSession(data.session);
        setProfileName(nameFromSession(data.session) || readSavedProfileName());
        setError(
          sessionError?.name === "AuthRetryableFetchError"
            ? "Não foi possível conectar para recuperar sua sessão. Confira sua conexão e tente entrar."
            : sessionError ? "Não foi possível recuperar sua sessão. Entre novamente." : "",
        );
        setLoading(false);
      })
      .catch(() => {
        if (active && !sessionEventReceived) {
          window.clearTimeout(restoreTimer);
          setError("Não foi possível conectar. Confira sua internet.");
          setLoading(false);
        }
      });
    return () => {
      active = false;
      window.clearTimeout(restoreTimer);
      subscription.unsubscribe();
    };
  }, []);
  async function saveProfileName(value: string) {
    const name = value.trim();
    if (!name || name.length > 80) throw new Error("Informe um nome de até 80 caracteres.");
    if (supabase && session) {
      const { error: updateError } = await supabase.auth.updateUser({ data: { full_name: name, name } });
      if (updateError) throw new Error("Não foi possível salvar o nome na sua conta.");
    }
    try { localStorage.setItem(profileNameKey, name); } catch { /* Storage is optional for account users. */ }
    setProfileName(name);
  }
  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        recovery,
        demo,
        profileName: profileName || "Minha vida, em ordem",
        setDemo,
        saveProfileName,
        error,
        finishRecovery: () => setRecovery(false),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
