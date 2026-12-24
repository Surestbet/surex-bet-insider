-- SUREX BET INSIDER: private personal bet tracker
create table if not exists public.surex_user_bets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  home_team text not null,
  away_team text not null,
  competition text,
  kickoff_date date,
  market text not null,
  selection text not null,
  odds numeric(10,3) not null check (odds > 1),
  stake numeric(14,2) not null check (stake > 0),
  status text not null default 'pending' check (status in ('pending','won','lost','void')),
  notes text,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create index if not exists surex_user_bets_user_created_idx on public.surex_user_bets(user_id, created_at desc);
alter table public.surex_user_bets enable row level security;
drop policy if exists "Users read own bet records" on public.surex_user_bets;
create policy "Users read own bet records" on public.surex_user_bets for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users add own bet records" on public.surex_user_bets;
create policy "Users add own bet records" on public.surex_user_bets for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users update own bet records" on public.surex_user_bets;
create policy "Users update own bet records" on public.surex_user_bets for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users delete own bet records" on public.surex_user_bets;
create policy "Users delete own bet records" on public.surex_user_bets for delete to authenticated using (auth.uid() = user_id);
