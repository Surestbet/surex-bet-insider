// Supabase Edge Function: football-data
// Required secret: API_FOOTBALL_KEY
// Configure verify_jwt = false. The API key remains server-side.

const API_BASE = "https://v3.football.api-sports.io";
const ALLOWED_ORIGINS = new Set(["https://surestbet.github.io"]);
const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Vary": "Origin",
};

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://surestbet.github.io";
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { ...corsHeaders, "Access-Control-Allow-Origin": allowOrigin } });
  }
  if (!ALLOWED_ORIGINS.has(origin)) {
    return Response.json({ error: "Origin not allowed" }, { status: 403, headers: corsHeaders });
  }
  if (req.method !== "GET") {
    return Response.json({ error: "Method not allowed" }, { status: 405, headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin } });
  }

  const apiKey = Deno.env.get("API_FOOTBALL_KEY");
  if (!apiKey) {
    return Response.json({ error: "API_FOOTBALL_KEY secret is missing in Supabase." }, { status: 500, headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin } });
  }

  const url = new URL(req.url);
  const action = url.searchParams.get("action") || "live";
  const params = new URLSearchParams();
  let endpoint = "/fixtures";
  let cacheSeconds = 30;

  if (action === "live") {
    params.set("live", "all");
    params.set("timezone", "Africa/Lagos");
    cacheSeconds = 30;
  } else if (action === "date") {
    const date = url.searchParams.get("date") || new Date().toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return Response.json({ error: "Invalid date. Use YYYY-MM-DD." }, { status: 400, headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin } });
    }
    params.set("date", date);
    params.set("timezone", "Africa/Lagos");
    cacheSeconds = 120;
  } else if (["detail", "stats", "events", "lineups"].includes(action)) {
    const id = url.searchParams.get("id") || "";
    if (!/^\d+$/.test(id)) {
      return Response.json({ error: "A valid numeric fixture ID is required." }, { status: 400, headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin } });
    }
    params.set("fixture", id);
    if (action === "detail") {
      params.set("id", id);
      params.delete("fixture");
      cacheSeconds = 60;
    } else {
      endpoint = action === "stats" ? "/fixtures/statistics" : action === "events" ? "/fixtures/events" : "/fixtures/lineups";
      cacheSeconds = 90;
    }
    params.set("timezone", "Africa/Lagos");
  } else if (action === "h2h") {
    const teams = url.searchParams.get("teams") || "";
    if (!/^\d+-\d+$/.test(teams)) {
      return Response.json({ error: "Team IDs must be supplied as home-away numeric IDs." }, { status: 400, headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin } });
    }
    endpoint = "/fixtures/headtohead";
    params.set("h2h", teams);
    params.set("last", "10");
    params.set("timezone", "Africa/Lagos");
    cacheSeconds = 300;
  } else {
    return Response.json({ error: "Unsupported action." }, { status: 400, headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin } });
  }

  try {
    const upstream = await fetch(API_BASE + endpoint + "?" + params.toString(), {
      headers: { "x-apisports-key": apiKey },
      signal: AbortSignal.timeout(12000),
    });
    const body = await upstream.json().catch(() => ({}));
    return Response.json(body, {
      status: upstream.ok ? 200 : upstream.status,
      headers: {
        ...corsHeaders,
        "Access-Control-Allow-Origin": origin,
        "Cache-Control": `public, max-age=${cacheSeconds}`,
      },
    });
  } catch (error) {
    return Response.json({ error: "Football data provider could not be reached.", detail: String(error?.message || error) }, {
      status: 502,
      headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin },
    });
  }
});
