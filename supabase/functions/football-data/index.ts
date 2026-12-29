// SUREXBET football data gateway — ordered provider fallback.
// Existing GOAL_API_KEY remains the primary provider.
// Optional free-tier secrets: API_FOOTBALL_KEY, SPORTMONKS_API_TOKEN, FOOTBALL_DATA_TOKEN.
// Never expose provider credentials to the browser.

const GOAL_BASE = "https://api.goal-api.com/v1";
const ALLOWED_ORIGINS = new Set(["https://surestbet.github.io"]);
const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Vary": "Origin",
};

function cleanName(value: unknown): string {
  return String(value ?? "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/\butd\b/g, "united").replace(/\bst\b/g, "saint").replace(/\b(fc|afc|cf|sc|club)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}
function asArray(value: any): any[] {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.response)) return value.response;
  if (Array.isArray(value?.data)) return value.data;
  if (Array.isArray(value?.data?.data)) return value.data.data;
  if (value && typeof value === "object" && (value.id || value.fixture || value.teams || value.homeTeam)) return [value];
  return [];
}
function fixtureMatch(m: any, home: string, away: string): boolean {
  const h = m?.homeTeam?.name || m?.homeTeam?.teamName || m?.home?.name || m?.home?.teamName || m?.teams?.home?.name || m?.team1?.teamName || m?.homeTeamName || "";
  const a = m?.awayTeam?.name || m?.awayTeam?.teamName || m?.away?.name || m?.away?.teamName || m?.teams?.away?.name || m?.team2?.teamName || m?.awayTeamName || "";
  return cleanName(h) === cleanName(home) && cleanName(a) === cleanName(away);
}
function mapApiFootball(m: any) {
  const status = m?.fixture?.status?.short || m?.fixture?.status?.long || "UNKNOWN";
  return {
    id: m?.fixture?.id, homeTeam: { name: m?.teams?.home?.name, logo: m?.teams?.home?.logo },
    awayTeam: { name: m?.teams?.away?.name, logo: m?.teams?.away?.logo },
    competition: { name: m?.league?.name }, date: m?.fixture?.date,
    status, minute: m?.fixture?.status?.elapsed ?? "", homeScore: m?.goals?.home,
    awayScore: m?.goals?.away, source: "API-Football",
  };
}
function mapSportmonks(m: any) {
  const participants = Array.isArray(m?.participants) ? m.participants : [];
  const home = participants.find((p: any) => p?.meta?.location === "home") || participants[0];
  const away = participants.find((p: any) => p?.meta?.location === "away") || participants[1];
  const scoreRows = Array.isArray(m?.scores) ? m.scores : [];
  const current = scoreRows.filter((x: any) => /CURRENT|2ND.?HALF|1ST.?HALF/i.test(String(x?.description || x?.type?.code || "")));
  const scoreFor = (id: any) => {
    const row = current.find((x: any) => String(x?.participant_id) === String(id)) || scoreRows.find((x: any) => String(x?.participant_id) === String(id));
    return row?.score?.goals ?? row?.score ?? null;
  };
  return {
    id: m?.id, homeTeam: { name: home?.name, logo: home?.image_path },
    awayTeam: { name: away?.name, logo: away?.image_path },
    competition: { name: m?.league?.name || m?.name || "Competition" },
    date: m?.starting_at, status: m?.state?.short_name || m?.state?.name || m?.state_id || "UNKNOWN",
    minute: m?.time?.minute ?? "", homeScore: scoreFor(home?.id), awayScore: scoreFor(away?.id),
    source: "Sportmonks",
  };
}
function mapFootballData(m: any) {
  return {
    id: m?.id, homeTeam: { name: m?.homeTeam?.name, logo: m?.homeTeam?.crest },
    awayTeam: { name: m?.awayTeam?.name, logo: m?.awayTeam?.crest },
    competition: { name: m?.competition?.name || "Competition" },
    date: m?.utcDate, status: m?.status || "UNKNOWN",
    minute: m?.minute ?? "", homeScore: m?.score?.fullTime?.home ?? m?.score?.regularTime?.home ?? null,
    awayScore: m?.score?.fullTime?.away ?? m?.score?.regularTime?.away ?? null,
    source: "football-data.org",
  };
}
async function getJson(url: string, headers: Record<string, string> = {}) {
  const response = await fetch(url, { headers: { Accept: "application/json", ...headers }, signal: AbortSignal.timeout(9000) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("HTTP " + response.status + (body?.message ? ": " + body.message : ""));
  return body;
}
function statusText(action: string) {
  return action === "live" ? "live fixtures" : "fixtures for the requested date";
}
async function getProviderData(action: string, date: string, incoming: URL, compareAll = false) {
  const providers: any[] = [];
  const add = (name: string, state: string, count = 0, detail = "") => providers.push({ name, state, count, detail });
  const exactHome = incoming.searchParams.get("home") || "";
  const exactAway = incoming.searchParams.get("away") || "";
  const hasExact = !!(exactHome && exactAway);
  const isMatch = (rows: any[]) => !hasExact || rows.some(row => fixtureMatch(row, exactHome, exactAway));

  const attempts: Array<{ name: string; configured: boolean; run: () => Promise<any[]> }> = [];
  const goalKey = Deno.env.get("GOAL_API_KEY");
  attempts.push({
    name: "GOAL API", configured: !!goalKey,
    run: async () => {
      if (!goalKey) return [];
      const path = action === "live" ? "/fixtures/live" : "/fixtures/date/" + date;
      const body = await getJson(GOAL_BASE + path, { Authorization: "Bearer " + goalKey });
      const rows = asArray(body?.data).length ? asArray(body.data) : asArray(body);
      return rows.map((row: any) => ({ ...row, source: "GOAL API" }));
    },
  });

  const apiFootballKey = Deno.env.get("API_FOOTBALL_KEY");
  attempts.push({
    name: "API-Football", configured: !!apiFootballKey,
    run: async () => {
      if (!apiFootballKey) return [];
      const q = action === "live" ? "live=all" : "date=" + encodeURIComponent(date);
      const body = await getJson("https://v3.football.api-sports.io/fixtures?" + q, { "x-apisports-key": apiFootballKey });
      return asArray(body).map(mapApiFootball);
    },
  });

  const sportmonksKey = Deno.env.get("SPORTMONKS_API_TOKEN");
  attempts.push({
    name: "Sportmonks", configured: !!sportmonksKey,
    run: async () => {
      if (!sportmonksKey) return [];
      const endpoint = action === "live" ? "livescores/inplay" : "fixtures/date/" + date;
      const body = await getJson("https://api.sportmonks.com/v3/football/" + endpoint + "?api_token=" + encodeURIComponent(sportmonksKey) + "&include=participants;scores;state;league");
      return asArray(body).map(mapSportmonks);
    },
  });

  const footballDataKey = Deno.env.get("FOOTBALL_DATA_TOKEN");
  attempts.push({
    name: "football-data.org", configured: !!footballDataKey,
    run: async () => {
      if (!footballDataKey) return [];
      const url = action === "live"
        ? "https://api.football-data.org/v4/matches?status=IN_PLAY,PAUSED"
        : "https://api.football-data.org/v4/matches?dateFrom=" + date + "&dateTo=" + date;
      const body = await getJson(url, { "X-Auth-Token": footballDataKey });
      return asArray(body?.matches).map(mapFootballData);
    },
  });

  const comparisons: any[] = [];
  for (const provider of attempts) {
    if (!provider.configured) { add(provider.name, "not_configured"); if (compareAll) comparisons.push({ name: provider.name, state: "not_configured", found: false }); continue; }
    try {
      const rows = await provider.run();
      const usable = rows.filter((row: any) => {
        const h = row?.homeTeam?.name || row?.homeTeam?.teamName || row?.home?.name || row?.teams?.home?.name || "";
        const a = row?.awayTeam?.name || row?.awayTeam?.teamName || row?.away?.name || row?.teams?.away?.name || "";
        return !!h && !!a;
      });
      add(provider.name, usable.length ? "ok" : "empty", usable.length);
      if (compareAll) {
        const matched = usable.find((row: any) => fixtureMatch(row, exactHome, exactAway));
        comparisons.push(matched ? {
          name: provider.name, state: "found", found: true,
          homeTeam: matched?.homeTeam?.name || matched?.home?.name || matched?.teams?.home?.name || matched?.homeTeamName || exactHome,
          awayTeam: matched?.awayTeam?.name || matched?.away?.name || matched?.teams?.away?.name || matched?.awayTeamName || exactAway,
          date: matched?.date || matched?.fixture?.date || null,
          competition: matched?.competition?.name || matched?.league?.name || null,
          status: matched?.status || matched?.fixture?.status?.long || matched?.fixture?.status?.short || null,
          homeScore: matched?.homeScore ?? matched?.goals?.home ?? matched?.score?.fullTime?.home ?? null,
          awayScore: matched?.awayScore ?? matched?.goals?.away ?? matched?.score?.fullTime?.away ?? null,
        } : { name: provider.name, state: usable.length ? "fixture_not_found" : "empty", found: false, fixturesChecked: usable.length });
        continue;
      }
      if (usable.length && isMatch(usable)) {
        return { response: usable, provider: provider.name, fallbackUsed: providers.some(p => p.state === "error" || p.state === "empty"), providerSummary: [...providers, { name: provider.name, state: "selected", count: usable.length }] };
      }
      if (hasExact) continue;
      if (usable.length) return { response: usable, provider: provider.name, fallbackUsed: providers.length > 0, providerSummary: providers };
    } catch (error) {
      add(provider.name, "error", 0, String(error?.message || error).slice(0, 180));
      if (compareAll) comparisons.push({ name: provider.name, state: "error", found: false, detail: String(error?.message || error).slice(0, 180) });
    }
  }
  if (compareAll) return { diagnostic: true, requested: { date, home: exactHome, away: exactAway }, providers: comparisons, matchingProviders: comparisons.filter(p => p.found).map(p => p.name), checkedAt: new Date().toISOString() };
  return { response: [], provider: "none", fallbackUsed: true, providerSummary: providers, error: "No configured provider returned " + statusText(action) + "." };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const headers = { ...corsHeaders, "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://surestbet.github.io" };
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (origin && !ALLOWED_ORIGINS.has(origin)) return Response.json({ error: "Origin not allowed" }, { status: 403, headers });
  if (req.method !== "GET") return Response.json({ error: "Method not allowed" }, { status: 405, headers });

  const incoming = new URL(req.url);
  const action = incoming.searchParams.get("action") || "live";
  const date = incoming.searchParams.get("date") || new Date().toISOString().slice(0, 10);
  if (action === "provider-check") {
    const home = incoming.searchParams.get("home") || "";
    const away = incoming.searchParams.get("away") || "";
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date) || !home.trim() || !away.trim()) {
      return Response.json({ error: "provider-check requires date=YYYY-MM-DD, home, and away." }, { status: 400, headers });
    }
    try {
      const result = await getProviderData("date", date, incoming, true);
      return Response.json(result, { status: 200, headers: { ...headers, "Cache-Control": "no-store" } });
    } catch (error) {
      return Response.json({ error: "Provider comparison failed.", detail: String(error?.message || error) }, { status: 502, headers });
    }
  }

  if (["live", "date"].includes(action)) {
    if (action === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ error: "Invalid date. Use YYYY-MM-DD." }, { status: 400, headers });
    // Pass the request search string into the provider selector without exposing credentials.
    try {
      const result = await getProviderData(action, date, incoming);
      const maxAge = action === "live" ? 25 : 90;
      return Response.json(result, { status: 200, headers: { ...headers, "Cache-Control": "public, max-age=" + maxAge } });
    } finally {
      // No shared request state is retained between invocations.
    }
  }

  // Detail endpoints remain on the existing primary provider to avoid breaking match-centre integrations.
  const apiKey = Deno.env.get("GOAL_API_KEY");
  if (!apiKey) return Response.json({ error: "GOAL_API_KEY is missing; detail endpoints are unavailable." }, { status: 503, headers });
  const id = incoming.searchParams.get("id") || "";
  let path = "";
  let cacheSeconds = 30;
  if (["detail", "stats", "events", "lineups"].includes(action)) {
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) return Response.json({ error: "A valid fixture ID is required." }, { status: 400, headers });
    const suffix = action === "detail" ? "" : action === "stats" ? "/statistics" : action === "events" ? "/events" : "/lineups";
    path = "/fixtures/" + encodeURIComponent(id) + suffix;
    cacheSeconds = action === "detail" ? 45 : action === "stats" || action === "events" ? 25 : 300;
  } else if (action === "h2h") {
    const teams = incoming.searchParams.get("teams") || "";
    const pair = teams.split("-");
    if (pair.length !== 2 || !pair.every(x => /^[A-Za-z0-9_]{1,100}$/.test(x))) return Response.json({ error: "Two valid team IDs are required for head-to-head." }, { status: 400, headers });
    path = "/h2h/" + encodeURIComponent(pair[0]) + "/" + encodeURIComponent(pair[1]) + "/direct";
    cacheSeconds = 300;
  } else {
    return Response.json({ error: "Unsupported action." }, { status: 400, headers });
  }
  try {
    const body = await getJson(GOAL_BASE + path, { Authorization: "Bearer " + apiKey });
    const data = body?.data ?? [];
    return Response.json({ response: Array.isArray(data) ? data : data === null ? [] : [data], provider: "GOAL API" }, {
      status: 200, headers: { ...headers, "Cache-Control": "public, max-age=" + cacheSeconds },
    });
  } catch (error) {
    return Response.json({ error: "GOAL API could not be reached.", detail: String(error?.message || error) }, { status: 502, headers });
  }
});
