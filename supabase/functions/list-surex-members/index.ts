import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://surestbet.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, cache-control, x-client-info, x-supabase-api-version",
  "Vary": "Origin",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
Deno.serve(async (req: Request) => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);
  const header = req.headers.get("Authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return json({ error: "A valid administrator session is required." }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const readDefaultKey = (variable: string): string | null => {
    const raw = Deno.env.get(variable);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && typeof parsed.default === "string") return parsed.default;
    } catch {
      // Legacy and singular key variables contain a plain string.
    }
    return raw;
  };
  const anon = Deno.env.get("SUPABASE_ANON_KEY") || readDefaultKey("SUPABASE_PUBLISHABLE_KEYS") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || readDefaultKey("SUPABASE_SECRET_KEYS") || Deno.env.get("SUPABASE_SECRET_KEY");
  if (!url || !anon || !service) return json({ error: "Supabase URL, publishable key, or server secret key is unavailable. Check the Edge Function environment." }, 500);
  const auth = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await auth.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Your sign-in session is invalid or expired." }, 401);
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: record, error: adminError } = await admin.from("manual_pick_admins").select("user_id").eq("user_id", authData.user.id).maybeSingle();
  if (adminError || !record) return json({ error: "You are not authorised to view registered members." }, 403);
  const users: Record<string, unknown>[] = [];
  const perPage = 1000;
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) return json({ error: "Could not retrieve member accounts." }, 502);
    const batch = data.users || [];
    for (const u of batch) users.push({
      id: u.id, email: u.email || null, created_at: u.created_at || null,
      email_confirmed_at: u.email_confirmed_at || null, last_sign_in_at: u.last_sign_in_at || null,
      username: typeof u.user_metadata?.username === "string" ? u.user_metadata.username : null,
      full_name: typeof u.user_metadata?.full_name === "string" ? u.user_metadata.full_name : null,
    });
    if (batch.length < perPage) break;
  }
  users.sort((a,b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
  return json({ total: users.length, users });
});
