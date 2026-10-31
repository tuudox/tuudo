import { createClient } from "@supabase/supabase-js";

type Action = "exchange" | "access" | "disconnect" | "status";
type Connection = {
  user_id: string;
  encrypted_refresh_token: string;
  encrypted_access_token: string;
  access_expires_at: string;
};

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const googleClientId = Deno.env.get("GOOGLE_CLIENT_ID") ?? "";
const googleClientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "";
const encryptionKey = Deno.env.get("GOOGLE_TOKEN_ENCRYPTION_KEY") ?? "";
const admin = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

function allowedOrigin(origin: string) {
  try {
    const url = new URL(origin);
    if (url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1")) return true;
    if (url.protocol !== "https:") return false;
    return url.hostname === "tuudo-tuudox.vercel.app"
      || url.hostname === "tuudo.vercel.app"
      || url.hostname === "tuudo-krd90h6n2-tuudox.vercel.app"
      || /^tuudo-[a-z0-9-]+-tuudox\.vercel\.app$/.test(url.hostname);
  } catch {
    return false;
  }
}

function response(body: Record<string, unknown>, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-requested-with",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });
}

function decodeBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function encodeBase64(value: Uint8Array) {
  let binary = "";
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function cryptoKey() {
  const raw = decodeBase64(encryptionKey);
  if (raw.length !== 32) throw new Error("invalid_encryption_key");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function encrypt(value: string, userId: string) {
  const key = await cryptoKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const additionalData = new TextEncoder().encode(`tuudo-google-calendar:${userId}`);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, key, new TextEncoder().encode(value));
  return `v1.${encodeBase64(iv)}.${encodeBase64(new Uint8Array(ciphertext))}`;
}

async function decrypt(value: string, userId: string) {
  const [version, encodedIv, encodedCiphertext] = value.split(".");
  if (version !== "v1" || !encodedIv || !encodedCiphertext) throw new Error("invalid_encrypted_token");
  const plaintext = await crypto.subtle.decrypt({
    name: "AES-GCM",
    iv: decodeBase64(encodedIv),
    additionalData: new TextEncoder().encode(`tuudo-google-calendar:${userId}`),
  }, await cryptoKey(), decodeBase64(encodedCiphertext));
  return new TextDecoder().decode(plaintext);
}

async function exchangeCode(code: string, redirectUri: string) {
  const body = new URLSearchParams({
    code,
    client_id: googleClientId,
    client_secret: googleClientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  return fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
}

async function renewAccess(refreshToken: string) {
  return fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: googleClientId,
      client_secret: googleClientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin") ?? "";
  if (!allowedOrigin(origin)) return new Response("Forbidden", { status: 403 });
  if (request.method === "OPTIONS") return response({ ok: true }, 200, origin);
  if (request.method !== "POST") return response({ error: "method_not_allowed" }, 405, origin);

  const authorization = request.headers.get("Authorization") ?? "";
  const jwt = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!jwt || !admin) return response({ error: "unauthorized" }, 401, origin);

  try {
    const { data: { user }, error: authError } = await admin.auth.getUser(jwt);
    if (authError || !user) return response({ error: "unauthorized" }, 401, origin);

    const body = await request.json().catch(() => null) as { action?: Action; code?: string; clientId?: string; force?: boolean } | null;
    const action = body?.action;
    if (action !== "exchange" && action !== "access" && action !== "disconnect" && action !== "status") {
      return response({ error: "invalid_request" }, 400, origin);
    }
    if (action !== "status" && (!googleClientId || !googleClientSecret || !encryptionKey)) {
      return response({ error: "calendar_connection_not_configured" }, 503, origin);
    }

    if (action === "exchange") {
      if (request.headers.get("X-Requested-With") !== "XmlHttpRequest" || typeof body?.code !== "string" || body.code.length < 8 || body.code.length > 4096) {
        return response({ error: "invalid_request" }, 400, origin);
      }
      if (body.clientId !== googleClientId) return response({ error: "google_oauth_client_mismatch" }, 400, origin);
      const tokenResponse = await exchangeCode(body.code, origin);
      const tokens = await tokenResponse.json().catch(() => ({})) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };
      if (!tokenResponse.ok) {
        const oauthError = tokens.error === "invalid_client" || tokens.error === "invalid_grant"
          ? `google_oauth_${tokens.error}`
          : "google_authorization_failed";
        console.warn("Google Calendar OAuth code exchange rejected", { status: tokenResponse.status, error: tokens.error ?? "unknown" });
        return response({ error: oauthError }, 400, origin);
      }
      if (!tokens.access_token) return response({ error: "google_authorization_failed" }, 400, origin);
      if (!tokens.refresh_token) return response({ error: "google_refresh_token_missing" }, 400, origin);
      const expiresAt = new Date(Date.now() + Math.max(60, Number(tokens.expires_in) || 3600) * 1000).toISOString();
      const { error } = await admin.from("google_calendar_connections").upsert({
        user_id: user.id,
        encrypted_refresh_token: await encrypt(tokens.refresh_token, user.id),
        encrypted_access_token: await encrypt(tokens.access_token, user.id),
        access_expires_at: expiresAt,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
      if (error) return response({ error: "connection_save_failed" }, 500, origin);
      return response({ connected: true }, 200, origin);
    }

    const { data, error } = await admin.from("google_calendar_connections")
      .select("user_id,encrypted_refresh_token,encrypted_access_token,access_expires_at")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) return response({ error: "connection_read_failed" }, 500, origin);
    if (action === "status") return response({ connected: Boolean(data), configured: Boolean(googleClientId && googleClientSecret && encryptionKey) }, 200, origin);

    if (action === "disconnect") {
      if (data) {
        const connection = data as Connection;
        const refreshToken = await decrypt(connection.encrypted_refresh_token, user.id);
        await fetch("https://oauth2.googleapis.com/revoke", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ token: refreshToken }),
        }).catch(() => undefined);
      }
      const { error: deleteError } = await admin.from("google_calendar_connections").delete().eq("user_id", user.id);
      if (deleteError) return response({ error: "disconnect_failed" }, 500, origin);
      return response({ connected: false }, 200, origin);
    }

    if (!data) return response({ connected: false }, 200, origin);
    const connection = data as Connection;
    if (!body?.force && Date.parse(connection.access_expires_at) > Date.now() + 60_000) {
      return response({ connected: true, accessToken: await decrypt(connection.encrypted_access_token, user.id), expiresAt: connection.access_expires_at }, 200, origin);
    }

    const refreshToken = await decrypt(connection.encrypted_refresh_token, user.id);
    const tokenResponse = await renewAccess(refreshToken);
    const tokens = await tokenResponse.json().catch(() => ({})) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };
    if (!tokenResponse.ok || !tokens.access_token) {
      if (tokens.error === "invalid_grant") await admin.from("google_calendar_connections").delete().eq("user_id", user.id);
      return response({ error: tokens.error === "invalid_grant" ? "reconnect_required" : "calendar_refresh_failed" }, tokens.error === "invalid_grant" ? 401 : 502, origin);
    }
    const expiresAt = new Date(Date.now() + Math.max(60, Number(tokens.expires_in) || 3600) * 1000).toISOString();
    const { error: updateError } = await admin.from("google_calendar_connections").update({
      ...(tokens.refresh_token ? { encrypted_refresh_token: await encrypt(tokens.refresh_token, user.id) } : {}),
      encrypted_access_token: await encrypt(tokens.access_token, user.id),
      access_expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    }).eq("user_id", user.id);
    if (updateError) return response({ error: "connection_update_failed" }, 500, origin);
    return response({ connected: true, accessToken: tokens.access_token, expiresAt }, 200, origin);
  } catch {
    return response({ error: "calendar_connection_failed" }, 500, origin);
  }
});
