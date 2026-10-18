import { createClient } from "@supabase/supabase-js";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const publicKey = "BNMNI3XGZQbj2GMDSBkv3x4wcPRcnaifMh2cEVYAygaXh-yB5LTo_2tp0acTIekThpIvz_pBvAUl72oQNMD-KOA";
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
  } catch { return false; }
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

function allowedPushEndpoint(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (
      url.hostname === "fcm.googleapis.com"
      || url.hostname === "web.push.apple.com"
      || url.hostname.endsWith(".push.apple.com")
      || url.hostname === "updates.push.services.mozilla.com"
      || url.hostname.endsWith(".push.services.mozilla.com")
      || url.hostname.endsWith(".notify.windows.com")
    );
  } catch { return false; }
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
    const raw = await request.text();
    if (raw.length > 16_384) return response({ error: "request_too_large" }, 413, origin);
    const body = JSON.parse(raw) as { action?: string; endpoint?: string; subscription?: Record<string, unknown> };

    if (body.action === "public-key") {
      if (!vapidPrivateKey) return response({ error: "push_not_configured" }, 503, origin);
      return response({ publicKey }, 200, origin);
    }
    if (body.action === "unsubscribe") {
      if (!allowedPushEndpoint(body.endpoint)) return response({ error: "invalid_subscription" }, 400, origin);
      const { error } = await admin.from("web_push_subscriptions").delete().eq("user_id", user.id).eq("endpoint", body.endpoint);
      if (error) return response({ error: "subscription_remove_failed" }, 500, origin);
      return response({ subscribed: false }, 200, origin);
    }
    if (body.action !== "subscribe" || !body.subscription || typeof body.subscription !== "object") {
      return response({ error: "invalid_request" }, 400, origin);
    }
    const subscription = body.subscription;
    const endpoint = subscription.endpoint;
    const keys = subscription.keys;
    if (!allowedPushEndpoint(endpoint) || !keys || typeof keys !== "object"
      || typeof (keys as Record<string, unknown>).p256dh !== "string"
      || typeof (keys as Record<string, unknown>).auth !== "string") {
      return response({ error: "invalid_subscription" }, 400, origin);
    }
    const { data: existing, error: lookupError } = await admin.from("web_push_subscriptions").select("user_id").eq("endpoint", endpoint).maybeSingle();
    if (lookupError) return response({ error: "subscription_save_failed" }, 500, origin);
    if (existing && existing.user_id !== user.id) return response({ error: "subscription_in_use" }, 409, origin);
    const userAgent = (request.headers.get("User-Agent") ?? "").slice(0, 500);
    const { error } = await admin.from("web_push_subscriptions").upsert({
      user_id: user.id,
      endpoint,
      subscription,
      user_agent: userAgent,
      updated_at: new Date().toISOString(),
    }, { onConflict: "endpoint" });
    if (error) return response({ error: "subscription_save_failed" }, 500, origin);
    return response({ subscribed: true }, 200, origin);
  } catch {
    return response({ error: "invalid_request" }, 400, origin);
  }
});
