import { createContext, useContext } from "react";
import type { Session } from "@supabase/supabase-js";
type AuthState = {
  session: Session | null;
  loading: boolean;
  recovery: boolean;
  demo: boolean;
  profileName: string;
  setDemo: (value: boolean) => void;
  saveProfileName: (name: string) => Promise<void>;
  finishRecovery: () => void;
  error: string;
};
export const AuthContext = createContext<AuthState | null>(null);
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider is required");
  return value;
}
