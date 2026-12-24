# Registered Members — Supabase setup

The Registered Members page is in the private SUREX BET INSIDER admin dashboard. A protected Supabase Edge Function supplies the member list. The service-role key is never placed in public website code.

## Deploy the Edge Function

1. Open the Supabase Dashboard for project `vqdchidrwbfumprwoljz`.
2. Open **Edge Functions** and create a function named **list-surex-members**.
3. Copy the complete source from `supabase/functions/list-surex-members/index.ts` in this repository into the function editor, then deploy it.
4. In the function's Secrets settings, ensure these secrets are set:
   - `SUPABASE_URL` = `https://vqdchidrwbfumprwoljz.supabase.co`
   - `SUPABASE_ANON_KEY` = the project's publishable/anon key
   - `SUPABASE_SERVICE_ROLE_KEY` = the project's service-role key. Keep this secret; never put it in website JavaScript or commit it to GitHub.
5. Confirm `supabase-manual-picks-setup.sql` has been run. The function checks `public.manual_pick_admins` before returning any records.

## View members

1. Open https://surestbet.github.io/surex-bet-insider/
2. Sign in to **My Admin Account** using the authorised administrator account.
3. Open **Registered Members**, then choose **Refresh Members**.

The function validates the signed-in user's access token and checks their user ID against the admin allow-list. It returns only email, username (if supplied), registration date, email-confirmation status and last sign-in time. It does not return passwords or login tokens.

GitHub Pages and the Supabase Edge Function are deployed separately. The member page will display a setup message until the Edge Function has been deployed and its secrets configured.
