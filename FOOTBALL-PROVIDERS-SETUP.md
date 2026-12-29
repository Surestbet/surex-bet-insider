# SUREXBET multi-provider football data

The `football-data` Supabase Edge Function now uses ordered fallback for live fixtures and date-based fixture lookups.

## Provider order

1. **GOAL API** — existing primary provider; keep the existing `GOAL_API_KEY` secret.
2. **API-Football / API-Sports** — optional backup; add `API_FOOTBALL_KEY`.
3. **Sportmonks** — optional backup; add `SPORTMONKS_API_TOKEN`.
4. **football-data.org** — optional backup; add `FOOTBALL_DATA_TOKEN`.

The function tries providers in order. For an exact fixture lookup, it continues until the requested home/away fixture is found, rather than accepting another match from the same date. For general live/date requests, it uses the first configured provider that returns usable fixtures. Provider errors and missing credentials are reported in `providerSummary`; secrets are never returned.

## Configure the free backup accounts

Add the following secrets in the Supabase Dashboard for project `vqdchidrwbfumprwoljz` under **Edge Functions → Secrets**. Do not put API keys in website JavaScript, GitHub files, or public messages.

- `API_FOOTBALL_KEY`: create a free API-Sports / API-Football account at https://www.api-football.com/. The free plan currently allows 100 requests/day and includes all endpoints, subject to its free-plan limits.
- `SPORTMONKS_API_TOKEN`: create a free account at https://www.sportmonks.com/football-api/free-plan/. The free plan currently covers four leagues (two fixed and two rotating) and allows 180 requests/hour.
- `FOOTBALL_DATA_TOKEN`: register at https://www.football-data.org/client/register. The free plan currently allows 10 requests/minute and access to a limited set of competitions.

Do not delete or replace `GOAL_API_KEY`. Add the three optional secrets one at a time. The app will continue to work with the existing provider if the optional secrets are not yet configured, but the corresponding backup providers will show as `not_configured`.

## Safety and coverage notes

- No free provider guarantees every league or every match worldwide.
- A missing fixture is not treated as a verified fixture.
- The API provider used for a score is identified in the response.
- A single provider's final score is not sufficient evidence to settle a prediction; the existing result-settlement verification rules remain in force.
- Free-plan limits can change. Confirm the provider dashboard before relying on a quota.
- Live Centre keeps SportScore as its first feed and calls the SUREXBET fallback gateway only when SportScore returns no usable matches. Search fixture validation uses the ordered provider fallback directly.
