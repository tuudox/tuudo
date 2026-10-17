import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";

import { AuthContext } from "./auth-state";
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [recovery, setRecovery] = useState(location.pathname === "/recuperar");
  const [error, setError] = useState("");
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
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, next) => {
      if (!active) return;
      setSession(next);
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
        if (!active) return;
        setSession(data.session);
        setError(
          sessionError
            ? "Não foi possível recuperar sua sessão. Entre novamente."
            : "",
        );
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setError("Não foi possível conectar. Confira sua internet.");
          setLoading(false);
        }
      });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        recovery,
        demo,
        setDemo,
        error,
        finishRecovery: () => setRecovery(false),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
