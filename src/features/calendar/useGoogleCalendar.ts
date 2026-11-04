import { useCallback, useEffect, useRef, useState } from "react";
import {
  CALENDAR_SCOPE,
  CalendarApiError,
  calendarDate,
  listCalendars,
  listDayEvents,
  type CalendarEvent,
  type GoogleCalendar,
} from "./google-calendar";
import { loadGoogleIdentity } from "./google-identity";
import { CalendarConnectionError, requestCalendarConnection } from "./google-calendar-auth";

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || "";
type AccessToken = { value: string; expiresAt: number };
const legacyTokenKey = (id: string) => `tuudo.google.calendar.token.${id}`;

function readAccessToken(response: { connected: boolean; accessToken?: string; expiresAt?: string }): AccessToken | null {
  const expiresAt = response.expiresAt ? Date.parse(response.expiresAt) : NaN;
  return response.connected && response.accessToken && Number.isFinite(expiresAt)
    ? { value: response.accessToken, expiresAt }
    : null;
}

function calendarError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function useGoogleCalendar(userId?: string, requestedDate?: string) {
  const configured = Boolean(clientId);
  const [sdkReady, setSdkReady] = useState(false);
  const [sdkAttempt, setSdkAttempt] = useState(0);
  const [token, setToken] = useState<AccessToken | null>(null);
  const [calendars, setCalendars] = useState<GoogleCalendar[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loadedDate, setLoadedDate] = useState("");
  const [error, setError] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [restoring, setRestoring] = useState(() => Boolean(userId && configured));
  const [calendarsLoadedFor, setCalendarsLoadedFor] = useState("");
  const [eventsLoadedFor, setEventsLoadedFor] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [identity, setIdentity] = useState({ userId, configured });
  if (identity.userId !== userId || identity.configured !== configured) {
    setIdentity({ userId, configured });
    setToken(null);
    setEvents([]);
    setCalendars([]);
    setSelected([]);
    setError("");
    setLoadedDate("");
    setRestoring(Boolean(userId && configured));
    setCalendarsLoadedFor("");
    setEventsLoadedFor("");
  }
  const mounted = useRef(true);
  const authGeneration = useRef(0);
  const refreshInFlight = useRef<Promise<AccessToken | null> | null>(null);
  const todayDate = calendarDate(new Date(now));
  const date = requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) && Number.isFinite(Date.parse(`${requestedDate}T12:00:00Z`)) && new Date(`${requestedDate}T12:00:00Z`).toISOString().slice(0,10)===requestedDate ? requestedDate : todayDate;
  const eventRequestKey = token ? `${token.value}|${date}|${selected.join(",")}|${refreshCount}` : "";

  const refreshAccess = useCallback((force = false) => {
    if (!userId) return Promise.resolve(null);
    if (refreshInFlight.current) return refreshInFlight.current;
    const generation = authGeneration.current;
    const request = (async () => {
      try {
        const response = await requestCalendarConnection("access", undefined, force);
        const next = readAccessToken(response);
        if (mounted.current && generation === authGeneration.current) {
          setToken(next);
          setError("");
        }
        return next;
      } catch (cause) {
        if (mounted.current && generation === authGeneration.current) {
          if (cause instanceof CalendarConnectionError && cause.code === "reconnect_required") setToken(null);
          setError(calendarError(cause, "Não foi possível restaurar sua conexão Google."));
        }
        return null;
      }
    })();
    refreshInFlight.current = request;
    void request.then(() => {
      if (refreshInFlight.current === request) refreshInFlight.current = null;
    });
    return request;
  }, [userId]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const generation = ++authGeneration.current;
    refreshInFlight.current = null;
    if (userId) {
      try { localStorage.removeItem(legacyTokenKey(userId)); } catch { /* Old browser token cleanup is best effort. */ }
    }
    if (!userId || !configured) return;

    let active = true;
    void refreshAccess().finally(() => {
      if (active && generation === authGeneration.current) setRestoring(false);
    });
    return () => {
      active = false;
    };
  }, [userId, configured, refreshAccess]);

  useEffect(() => {
    if (!userId || !configured) return;
    let active = true;
    void loadGoogleIdentity()
      .then(() => { if (active) setSdkReady(true); })
      .catch((cause: unknown) => { if (active) setError(calendarError(cause, "Não foi possível preparar a conexão Google.")); });
    return () => { active = false; };
  }, [userId, configured, sdkAttempt]);

  useEffect(() => {
    const update = () => setNow(Date.now());
    const interval = window.setInterval(update, 60_000);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", update);
    };
  }, []);

  useEffect(() => {
    if (!token || !userId) return;
    const delay = Math.max(0, token.expiresAt - Date.now() - 60_000);
    const timer = window.setTimeout(() => { void refreshAccess(true); }, delay);
    const refreshWhenReturning = () => {
      if (token.expiresAt - Date.now() < 90_000) void refreshAccess(token.expiresAt - Date.now() < 60_000);
    };
    window.addEventListener("focus", refreshWhenReturning);
    window.addEventListener("online", refreshWhenReturning);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refreshWhenReturning);
      window.removeEventListener("online", refreshWhenReturning);
    };
  }, [token, userId, refreshAccess]);

  useEffect(() => {
    if (!token) return;
    const abort = new AbortController();
    void listCalendars(token.value, abort.signal)
      .then((rows) => {
        if (abort.signal.aborted) return;
        setCalendars(rows);
        setSelected((current) => {
          const stillAvailable = current.filter((id) => rows.some((calendar) => calendar.id === id));
          if (stillAvailable.length) return stillAvailable;
          const preferred = rows.find((calendar) => calendar.name.toLocaleLowerCase("pt-BR") === "marcio vinicius")
            || rows.find((calendar) => calendar.primary);
          return preferred ? [preferred.id] : [];
        });
      })
      .catch((cause: unknown) => {
        if (abort.signal.aborted) return;
        if (cause instanceof CalendarApiError && cause.status === 401) {
          void refreshAccess(true);
          return;
        }
        setError(calendarError(cause, "Não foi possível listar seus calendários."));
      })
      .finally(() => { if (!abort.signal.aborted) setCalendarsLoadedFor(token.value); });
    return () => abort.abort();
  }, [token, refreshAccess]);

  useEffect(() => {
    if (!token || !calendars.length) return;
    const abort = new AbortController();
    void listDayEvents(token.value, calendars.filter((calendar) => selected.includes(calendar.id)), date, abort.signal)
      .then((rows) => {
        if (!abort.signal.aborted) {
          setEvents(rows);
          setLoadedDate(date);
        }
      })
      .catch((cause: unknown) => {
        if (abort.signal.aborted) return;
        if (cause instanceof CalendarApiError && cause.status === 401) {
          void refreshAccess(true);
          return;
        }
        setError(calendarError(cause, "Não foi possível consultar os compromissos."));
      })
      .finally(() => { if (!abort.signal.aborted) setEventsLoadedFor(eventRequestKey); });
    return () => abort.abort();
  }, [token, calendars, selected, date, refreshCount, eventRequestKey, refreshAccess]);

  function connect() {
    if (!userId || !sdkReady || !window.google) return;
    const generation = ++authGeneration.current;
    setConnecting(true);
    setError("");
    try {
      const client = window.google.accounts.oauth2.initCodeClient({
        client_id: clientId,
        scope: CALENDAR_SCOPE,
        ux_mode: "popup",
        select_account: true,
        callback: (result) => {
          if (!mounted.current || generation !== authGeneration.current) return;
          if (result.error || !result.code) {
            setConnecting(false);
            setError("O Google não concluiu a autorização. Tente conectar novamente.");
            return;
          }
          void (async () => {
            try {
              await requestCalendarConnection("exchange", result.code, false, clientId);
              const response = await requestCalendarConnection("access");
              if (!mounted.current || generation !== authGeneration.current) return;
              setToken(readAccessToken(response));
              setCalendars([]);
              setSelected([]);
              setEvents([]);
              setError("");
            } catch (cause) {
              if (mounted.current && generation === authGeneration.current) setError(calendarError(cause, "Não foi possível concluir a conexão Google."));
            } finally {
              if (mounted.current && generation === authGeneration.current) setConnecting(false);
            }
          })();
        },
        error_callback: (cause) => {
          if (!mounted.current || generation !== authGeneration.current) return;
          setConnecting(false);
          setError(cause.type === "popup_closed"
            ? "A conexão foi cancelada. Seus calendários não foram alterados."
            : "O navegador bloqueou a janela do Google. Permita a abertura e tente novamente.");
        },
      });
      client.requestCode();
    } catch {
      setConnecting(false);
      setError("Não foi possível abrir a conexão Google. Tente novamente.");
    }
  }

  async function disconnect() {
    if (!userId) return;
    const generation = ++authGeneration.current;
    setConnecting(true);
    setError("");
    try {
      await requestCalendarConnection("disconnect");
      if (!mounted.current || generation !== authGeneration.current) return;
      setToken(null);
      setEvents([]);
      setCalendars([]);
      setSelected([]);
      setLoadedDate("");
    } catch (cause) {
      if (mounted.current && generation === authGeneration.current) setError(calendarError(cause, "Não foi possível desconectar a agenda."));
    } finally {
      if (mounted.current && generation === authGeneration.current) setConnecting(false);
    }
  }

  function refresh() {
    if (!sdkReady) {
      setError("");
      setSdkAttempt((count) => count + 1);
    } else if (!token) {
      connect();
    } else {
      setEvents([]);
      setError("");
      setRefreshCount((count) => count + 1);
    }
  }

  return {
    configured,
    sdkReady,
    connected: Boolean(token),
    connecting,
    silentConnecting: restoring,
    loading: restoring || Boolean(token && (calendars.length > 0 && calendarsLoadedFor !== token.value || calendarsLoadedFor === token.value && !error && calendars.length > 0 && eventsLoadedFor !== eventRequestKey)),
    calendars,
    selected,
    events: loadedDate === date ? events : [],
    error,
    date,
    todayDate,
    now,
    connect,
    disconnect,
    select: (ids: string[]) => {
      setEvents([]);
      setError("");
      setSelected(ids.filter((id) => calendars.some((calendar) => calendar.id === id)));
    },
    refresh,
  };
}

export type GoogleCalendarState = ReturnType<typeof useGoogleCalendar>;
