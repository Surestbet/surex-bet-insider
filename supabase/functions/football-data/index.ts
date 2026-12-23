// Supabase Edge Function: football-data
// Required Supabase secret: GOAL_API_KEY
// Configure verify_jwt = false. The GOAL API key remains server-side.

const API_BASE = "https://api.goal-api.com/v1";
const ALLOWED_ORIGINS = new Set(["https://surestbet.github.io"]);
const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Vary": "Origin",
};

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://surestbet.github.io";
  const headers = { ...corsHeaders, "Access-Control-Allow-Origin": allowOrigin };
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (!ALLOWED_ORIGINS.has(origin)) return Response.json({ error: "Origin not allowed" }, { status: 403, headers });
  if (req.method !== "GET") return Response.json({ error: "Method not allowed" }, { status: 405, headers });

  const apiKey = Deno.env.get("GOAL_API_KEY");
  if (!apiKey) return Response.json({ error: "GOAL_API_KEY secret is missing in Supabase Edge Function Secrets." }, { status: 500, headers });

  const incoming = new URL(req.url);
  const action = incoming.searchParams.get("action") || "live";
  const id = incoming.searchParams.get("id") || "";
  let path = "";
  let cacheSeconds = 30;

  if (action === "live") {
    path = "/fixtures/live";
    cacheSeconds = 25;
  } else if (action === "date") {
    const date = incoming.searchParams.get("date") || new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ error: "Invalid date. Use YYYY-MM-DD." }, { status: 400, headers });
    path = "/fixtures/date/" + date;
    cacheSeconds = 90;
  } else if (["detail", "stats", "events", "lineups"].includes(action)) {
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) return Response.json({ error: "A valid fixture ID is required." }, { status: 400, headers });
    const suffix = action === "detail" ? "" : action === "stats" ? "/statistics" : action === "events" ? "/events" : "/lineups";
    path = "/fixtures/" + encodeURIComponent(id) + suffix;
    cacheSeconds = action === "detail" ? 45 : action === "stats" || action === "events" ? 25 : 300;
  } else if (action === "h2h") {
    const teams = incoming.searchParams.get("teams") || "";
    const pair = teams.split("-");
    if (pair.length !== 2 || !pair.every(x => /^[A-Za-z0-9_]{1,100}$/.test(x))) {
      return Response.json({ error: "Two valid team IDs are required for head-to-head." }, { status: 400, headers });
    }
    path = "/h2h/" + encodeURIComponent(pair[0]) + "/" + encodeURIComponent(pair[1]) + "/direct";
    cacheSeconds = 300;
  } else {
    return Response.json({ error: "Unsupported action." }, { status: 400, headers });
  }

  try {
    const upstream = await fetch(API_BASE + path, {
      headers: { Authorization: "Bearer " + apiKey, Accept: "application/json" },
      signal: AbortSignal.timeout(12000),
    });
    const body = await upstream.json().catch(() => ({}));
    if (!upstream.ok || body?.success === false) {
      const detail = body?.error?.message || body?.message || body?.error || ("GOAL API returned HTTP " + upstream.status);
      return Response.json({ error: String(detail), providerStatus: upstream.status, providerBody: body }, {
        status: upstream.ok ? 502 : upstream.status,
        headers: { ...headers, "Cache-Control": "no-store" },
      });
    }
    const data = body?.data ?? [];
    return Response.json({ response: Array.isArray(data) ? data : data === null ? [] : [data], provider: "GOAL API" }, {
      status: 200,
      headers: { ...headers, "Cache-Control": "public, max-age=" + cacheSeconds },
    });
  } catch (error) {
    return Response.json({ error: "GOAL API could not be reached.", detail: String(error?.message || error) }, {
      status: 502,
      headers: { ...headers, "Cache-Control": "no-store" },
    });
  }
});
