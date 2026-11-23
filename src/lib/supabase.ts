import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
// Fail closed rather than connect to another project through an accidental env change.
const expectedHost = "iqsuankjqwpklwvlnfgy.supabase.co";
const authRequestLimitMs = 10_000;
const fetchWithAuthDeadline: typeof fetch = (input, init) => {
  const endpoint = new URL(input instanceof Request ? input.url : input, url);
  if (endpoint.hostname !== expectedHost || !endpoint.pathname.startsWith("/auth/v1/")) {
    return fetch(input, init);
  }
  const existingSignal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
  const deadline = AbortSignal.timeout(authRequestLimitMs);
  return fetch(input, { ...init, signal: existingSignal ? AbortSignal.any([existingSignal, deadline]) : deadline });
};
export const supabase =
  url && key && new URL(url).hostname === expectedHost
    ? createClient<Database>(url, key, {
        global: { fetch: fetchWithAuthDeadline },
        auth: {
          storageKey: "tuudo.auth.v1",
          flowType: "pkce",
          detectSessionInUrl: true,
        },
      })
    : null;
