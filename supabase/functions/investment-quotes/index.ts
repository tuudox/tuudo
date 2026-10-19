import { createClient } from "@supabase/supabase-js";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const brapiToken = Deno.env.get("BRAPI_API_TOKEN") ?? "";
const admin = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

function allowedOrigin(origin: string) {
  try {
    const url = new URL(origin);
    if (url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1")) return true;
    return url.protocol === "https:" && (
      url.hostname === "tuudo-tuudox.vercel.app"
      || url.hostname === "tuudo.vercel.app"
      || url.hostname === "tuudo-krd90h6n2-tuudox.vercel.app"
      || /^tuudo-[a-z0-9-]+-tuudox\.vercel\.app$/.test(url.hostname)
    );
  } catch { return false; }
}

function respond(body: Record<string, unknown>, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin") ?? "";
  if (!allowedOrigin(origin)) return new Response("Forbidden", { status: 403 });
  if (request.method === "OPTIONS") return respond({ ok: true }, 200, origin);
  if (request.method !== "POST") return respond({ error: "method_not_allowed" }, 405, origin);

  const authorization = request.headers.get("Authorization") ?? "";
  const jwt = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!jwt || !admin) return respond({ error: "unauthorized" }, 401, origin);

  try {
    const { data: { user }, error: authError } = await admin.auth.getUser(jwt);
    if (authError || !user) return respond({ error: "unauthorized" }, 401, origin);
    const raw = await request.text();
    if (raw.length > 8_192) return respond({ error: "request_too_large" }, 413, origin);
    const body = JSON.parse(raw) as { symbols?: unknown };
    if (!Array.isArray(body.symbols) || body.symbols.length < 1 || body.symbols.length > 40) {
      return respond({ error: "invalid_symbols" }, 400, origin);
    }
    const symbols = [...new Set(body.symbols.map(symbol => typeof symbol === "string" ? symbol.trim().toUpperCase() : ""))];
    if (symbols.some(symbol => !/^[A-Z0-9.-]{1,20}$/.test(symbol))) return respond({ error: "invalid_symbols" }, 400, origin);

    const quotes: Array<{ ticker: string; price: number; currency: "BRL"; fetchedAt: string; marketTime?: string }> = [];
    const unavailable: string[] = [];
    let needsToken = false;
    for (const ticker of symbols) {
      const headers = new Headers({ Accept: "application/json" });
      if (brapiToken) headers.set("Authorization", `Bearer ${brapiToken}`);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8_000);
      try {
        const response = await fetch(`https://brapi.dev/api/quote/${encodeURIComponent(ticker)}`, { headers, signal: controller.signal });
        const payload = await response.json().catch(() => ({})) as { results?: Array<{ symbol?: string; currency?: string; regularMarketPrice?: number; regularMarketTime?: string }> };
        const item = payload.results?.find(result => result.symbol?.toUpperCase() === ticker);
        if (!response.ok || !item || item.currency !== "BRL" || typeof item.regularMarketPrice !== "number" || !Number.isFinite(item.regularMarketPrice) || item.regularMarketPrice <= 0) {
          if (!brapiToken && (response.status === 401 || response.status === 403)) needsToken = true;
          unavailable.push(ticker);
          continue;
        }
        quotes.push({ ticker, price: item.regularMarketPrice, currency: "BRL", fetchedAt: new Date().toISOString(), marketTime: item.regularMarketTime });
      } catch {
        unavailable.push(ticker);
      } finally {
        clearTimeout(timeout);
      }
    }
    return respond({ quotes, unavailable, needsToken }, 200, origin);
  } catch {
    return respond({ error: "quote_lookup_failed" }, 400, origin);
  }
});
