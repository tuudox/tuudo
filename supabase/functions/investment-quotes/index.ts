import { createClient } from "@supabase/supabase-js";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const brapiToken = Deno.env.get("BRAPI_API_TOKEN") ?? "";
const alphaVantageKey = Deno.env.get("ALPHA_VANTAGE_API_KEY") ?? "";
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
      "Access-Control-Allow-Origin": origin || "*",
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin",
    },
  });
}

async function getJson(url: string, headers?: Headers) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(url, { headers, signal: controller.signal });
    const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
    return { response, payload };
  } finally { clearTimeout(timeout); }
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin") ?? "";
  if (origin && !allowedOrigin(origin)) return new Response("Forbidden", { status: 403 });
  if (request.method === "OPTIONS") return respond({ ok: true }, 200, origin);
  if (request.method !== "POST") return respond({ error: "method_not_allowed" }, 405, origin);

  const authorization = request.headers.get("Authorization") ?? "";
  const jwt = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!jwt || !admin) return respond({ error: "unauthorized" }, 401, origin);
  let scheduledCall = false;
  if (!origin) {
    const { data, error } = await admin.rpc("verify_push_cron_token", { candidate: jwt });
    if (error || data !== true) return respond({ error: "unauthorized" }, 401, origin);
    scheduledCall = true;
  }

  try {
    if (!scheduledCall) {
      const { data: { user }, error: authError } = await admin.auth.getUser(jwt);
      if (authError || !user) return respond({ error: "unauthorized" }, 401, origin);
    }
    const raw = await request.text();
    if (raw.length > 8_192) return respond({ error: "request_too_large" }, 413, origin);
    const body = JSON.parse(raw) as { symbols?: unknown };
    if (!Array.isArray(body.symbols) || body.symbols.length < 1 || body.symbols.length > 40) {
      return respond({ error: "invalid_symbols" }, 400, origin);
    }
    const symbols = [...new Set(body.symbols.map(symbol => typeof symbol === "string" ? symbol.trim().toUpperCase() : ""))];
    if (symbols.some(symbol => !/^[A-Z0-9.-]{1,20}$/.test(symbol))) return respond({ error: "invalid_symbols" }, 400, origin);

    const quotes: Array<{ ticker: string; price: number; currency: "BRL" | "USD"; fxRateToBrl?: number; fetchedAt: string; marketTime?: string }> = [];
    const unavailable: string[] = [];
    const brSymbols = symbols.filter(ticker => /^[A-Z]{4}\d{1,2}$/.test(ticker));
    const usSymbols = symbols.filter(ticker => !/^[A-Z]{4}\d{1,2}$/.test(ticker));
    let needsToken = false;
    let needsAlphaVantageToken = false;
    let providerLimitReached = false;

    for (const ticker of brSymbols) {
      const headers = new Headers({ Accept: "application/json" });
      if (brapiToken) headers.set("Authorization", `Bearer ${brapiToken}`);
      try {
        const { response, payload } = await getJson(`https://brapi.dev/api/quote/${encodeURIComponent(ticker)}`, headers);
        const results = Array.isArray(payload.results) ? payload.results as Array<Record<string, unknown>> : [];
        const item = results.find(result => typeof result.symbol === "string" && result.symbol.toUpperCase() === ticker);
        const price = item?.regularMarketPrice;
        if (!response.ok || !item || item.currency !== "BRL" || typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
          if (!brapiToken && (response.status === 401 || response.status === 403)) needsToken = true;
          unavailable.push(ticker);
          continue;
        }
        quotes.push({ ticker, price, currency: "BRL", fetchedAt: new Date().toISOString(), marketTime: typeof item.regularMarketTime === "string" ? item.regularMarketTime : undefined });
      } catch { unavailable.push(ticker); }
    }

    if (usSymbols.length && !alphaVantageKey) {
      unavailable.push(...usSymbols);
      needsAlphaVantageToken = true;
    } else if (usSymbols.length) {
      // Alpha Vantage's free allowance is 25 requests/day. Reserve one request
      // for USD/BRL and process at most 24 US symbols in a single refresh.
      const selected = usSymbols.slice(0, 24);
      unavailable.push(...usSymbols.slice(24));
      const key = encodeURIComponent(alphaVantageKey);
      try {
        const fxResult = await getJson(`https://www.alphavantage.co/query?function=CURRENCY_EXCHANGE_RATE&from_currency=USD&to_currency=BRL&apikey=${key}`);
        const fxData = fxResult.payload["Realtime Currency Exchange Rate"] as Record<string, unknown> | undefined;
        const fx = Number(fxData?.["5. Exchange Rate"]);
        if (!fxResult.response.ok || !Number.isFinite(fx) || fx <= 0) {
          const hasLimit = Boolean(fxResult.payload.Note || fxResult.payload.Information);
          providerLimitReached ||= hasLimit;
          unavailable.push(...selected);
        } else {
          for (const ticker of selected) {
            try {
              const result = await getJson(`https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${encodeURIComponent(ticker)}&apikey=${key}`);
              const item = result.payload["Global Quote"] as Record<string, unknown> | undefined;
              const price = Number(item?.["05. price"]);
              if (!result.response.ok || !item || !Number.isFinite(price) || price <= 0) {
                providerLimitReached ||= Boolean(result.payload.Note || result.payload.Information);
                unavailable.push(ticker);
                continue;
              }
              quotes.push({ ticker, price, currency: "USD", fxRateToBrl: fx, fetchedAt: new Date().toISOString(), marketTime: typeof item["07. latest trading day"] === "string" ? item["07. latest trading day"] : undefined });
            } catch { unavailable.push(ticker); }
          }
        }
      } catch { unavailable.push(...selected); }
    }

    return respond({ quotes, unavailable: [...new Set(unavailable)], needsToken, needsAlphaVantageToken, providerLimitReached }, 200, origin);
  } catch {
    return respond({ error: "quote_lookup_failed" }, 400, origin);
  }
});
