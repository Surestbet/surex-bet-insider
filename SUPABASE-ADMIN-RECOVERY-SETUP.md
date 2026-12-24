# SUREX admin account recovery

This is a temporary, tightly scoped recovery function for the existing SUREX BET INSIDER administrator account. It does not create a user or change the user's ID or row in `public.manual_pick_admins`.

## 1. Configure a private recovery secret

In Supabase Dashboard, open **Project Settings → Edge Functions → Secrets** (or **Edge Functions → Secrets**, depending on the dashboard layout).

Add a secret named:

`SUREX_ADMIN_RECOVERY_SECRET`

Set its value to a newly generated random secret with at least 32 characters. Keep it private. Do not put it in the website, GitHub, or this chat.

The function also uses the project's existing `SUPABASE_URL` and server-side secret key. It accepts `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY`, or the default value in `SUPABASE_SECRET_KEYS`.

## 2. Deploy the function

Open **Edge Functions → Create a new function** named `recover-surex-admin`, or open that function if it already exists. Replace its source with:

`supabase/functions/recover-surex-admin/index.ts`

Deploy it.

Because this endpoint uses its own high-entropy `x-recovery-secret` check, turn **Verify JWT** off for this function only if the dashboard test panel requires it. Never disable JWT verification on other functions. The recovery secret must be configured before using the endpoint.

## 3. Call it from the Supabase function Test panel

Use **POST** with header:

- `Content-Type: application/json`
- `x-recovery-secret: YOUR_PRIVATE_RECOVERY_SECRET`

Request body:

```json
{
  "email": "THE_EXACT_EXISTING_ADMIN_EMAIL",
  "password": "YOUR_NEW_PASSWORD_AT_LEAST_12_CHARACTERS"
}
```

Enter the password and secret directly in the Supabase Dashboard only. Do not send them to anyone or put them in GitHub. The function checks that the email already exists and that its user ID is already present in `public.manual_pick_admins` before updating the password with Supabase Auth Admin API. It never creates users or grants admin access.

A successful response contains `"success": true`. Then sign in to the website using the existing email and new password.

## 4. Remove the recovery endpoint after use

After successfully signing in, remove the `SUREX_ADMIN_RECOVERY_SECRET` from Edge Function secrets and delete or disable the `recover-surex-admin` function. This is a temporary recovery route, not a permanent public feature.
