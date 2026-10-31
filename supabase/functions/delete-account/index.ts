import { createClient } from "@supabase/supabase-js";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = supabaseUrl && serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;

function allowedOrigin(origin: string) {
  try {
    const url = new URL(origin);
    if (url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1")) return true;
    return url.protocol === "https:" && (url.hostname === "tuudo-tuudox.vercel.app" || url.hostname === "tuudo.vercel.app" || /^tuudo-[a-z0-9-]+-tuudox\.vercel\.app$/.test(url.hostname));
  } catch { return false; }
}

function reply(body: Record<string, unknown>, status: number, origin: string) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" } });
}

Deno.serve(async request => {
  const origin = request.headers.get("Origin") ?? "";
  if (!allowedOrigin(origin)) return new Response("Forbidden", { status: 403 });
  if (request.method === "OPTIONS") return reply({ ok: true }, 200, origin);
  if (request.method !== "POST") return reply({ error: "method_not_allowed" }, 405, origin);
  const jwt = (request.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt || !admin) return reply({ error: "unauthorized" }, 401, origin);
  try {
    const raw = await request.text();
    if (raw.length > 256) return reply({ error: "invalid_request" }, 400, origin);
    const body = JSON.parse(raw) as { confirmation?: unknown };
    if (body.confirmation !== "EXCLUIR") return reply({ error: "confirmation_required" }, 400, origin);
    const { data: { user }, error: authError } = await admin.auth.getUser(jwt);
    if (authError || !user) return reply({ error: "unauthorized" }, 401, origin);
    const { error: signOutError } = await admin.auth.admin.signOut(jwt, "global");
    if (signOutError) return reply({ error: "session_revocation_failed" }, 500, origin);
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) return reply({ error: "deletion_failed" }, 500, origin);
    return reply({ deleted: true }, 200, origin);
  } catch {
    return reply({ error: "invalid_request" }, 400, origin);
  }
});
