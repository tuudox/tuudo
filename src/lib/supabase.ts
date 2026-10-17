import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
// Fail closed rather than connect to another project through an accidental env change.
const expectedHost = "iqsuankjqwpklwvlnfgy.supabase.co";
export const supabase =
  url && key && new URL(url).hostname === expectedHost
    ? createClient<Database>(url, key, {
        auth: {
          storageKey: "tuudo.auth.v1",
          flowType: "pkce",
          detectSessionInUrl: true,
        },
      })
    : null;
