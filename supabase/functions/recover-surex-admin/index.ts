import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://supabase.com",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-recovery-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const expectedSecret = Deno.env.get("SUREX_ADMIN_RECOVERY_SECRET") || "";
  const suppliedSecret = req.headers.get("x-recovery-secret") || "";
  if (expectedSecret.length < 32 || suppliedSecret !== expectedSecret) {
    return json({ error: "Recovery authorization failed. Check the recovery secret." }, 401);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
    Deno.env.get("SUPABASE_SECRET_KEY") ||
    (() => {
      try {
        const value = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "");
        return typeof value?.default === "string" ? value.default : "";
      } catch {
        return "";
      }
    })();

  if (!url || !serviceKey) {
    return json({ error: "Supabase URL or server secret key is not configured." }, 500);
  }

  let body: { email?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Request body must be valid JSON." }, 400);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Enter the exact email address of your existing admin account." }, 400);
  }
  if (password.length < 12 || password.length > 128) {
    return json({ error: "Choose a password between 12 and 128 characters." }, 400);
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let matchedUser: { id: string; email?: string } | null = null;
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return json({ error: "Could not look up the existing account." }, 502);
    matchedUser = data.users.find((user) => user.email?.toLowerCase() === email) || null;
    if (matchedUser || data.users.length < 1000) break;
  }
  if (!matchedUser) return json({ error: "No account with that email was found. No changes were made." }, 404);

  const { data: adminRecord, error: adminCheckError } = await admin
    .from("manual_pick_admins")
    .select("user_id")
    .eq("user_id", matchedUser.id)
    .maybeSingle();

  if (adminCheckError) return json({ error: "Could not verify the existing admin permission." }, 500);
  if (!adminRecord) return json({ error: "This account is not listed as an authorised SUREX administrator. No changes were made." }, 403);

  const { error: updateError } = await admin.auth.admin.updateUserById(matchedUser.id, { password });
  if (updateError) return json({ error: "Supabase could not update the password: " + updateError.message }, 400);

  return json({ success: true, message: "Password updated for the existing authorised admin account. Its user ID and admin permissions were not changed." });
});
