import { supabase } from "../../lib/supabase";

type CalendarAuthAction = "exchange" | "access" | "disconnect";
type CalendarAuthResponse = {
  connected: boolean;
  accessToken?: string;
  expiresAt?: string;
};

export class CalendarConnectionError extends Error {
  code: string;

  constructor(code: string) {
    const message = code === "reconnect_required"
      ? "A autorização do Google expirou. Conecte a agenda novamente para continuar."
      : code === "calendar_connection_not_configured"
        ? "A conexão segura com o Google ainda precisa ser configurada."
        : code === "google_authorization_failed"
          ? "O Google não concluiu a autorização. Tente conectar novamente."
          : "Não foi possível atualizar a conexão da agenda. Tente novamente.";
    super(message);
    this.name = "CalendarConnectionError";
    this.code = code;
  }
}

export async function requestCalendarConnection(
  action: CalendarAuthAction,
  code?: string,
  force = false,
): Promise<CalendarAuthResponse> {
  if (!supabase) throw new CalendarConnectionError("calendar_connection_not_configured");
  const { data, error: sessionError } = await supabase.auth.getSession();
  const session = data.session;
  if (sessionError || !session) throw new CalendarConnectionError("unauthorized");

  const endpoint = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-calendar`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      "Content-Type": "application/json",
      ...(action === "exchange" ? { "X-Requested-With": "XmlHttpRequest" } : {}),
    },
    body: JSON.stringify({ action, ...(code ? { code } : {}), ...(force ? { force: true } : {}) }),
    cache: "no-store",
    credentials: "omit",
  });
  const payload = await response.json().catch(() => ({})) as CalendarAuthResponse & { error?: string };
  if (!response.ok) throw new CalendarConnectionError(payload.error || "calendar_connection_failed");
  return payload;
}
