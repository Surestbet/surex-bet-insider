-- SUREX BET INSIDER: Free Bet Codes page
-- Run this in Supabase SQL Editor after the manual picks setup has created is_manual_pick_admin().

create table if not exists public.free_bet_codes (
  id uuid primary key default gen_random_uuid(),
  bookmaker text not null,
  booking_code text not null,
  match_count integer not null check (match_count between 1 and 100),
  total_odds numeric(12,2) not null check (total_odds > 1),
  matches text not null default '',
  expires_at date,
  published boolean not null default true,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.free_bet_codes enable row level security;

drop policy if exists "Visitors can view published free bet codes" on public.free_bet_codes;
create policy "Visitors can view published free bet codes"
on public.free_bet_codes for select to anon, authenticated
using (published = true or public.is_manual_pick_admin());

drop policy if exists "Only SUREX admins can publish free bet codes" on public.free_bet_codes;
create policy "Only SUREX admins can publish free bet codes"
on public.free_bet_codes for insert to authenticated
with check (public.is_manual_pick_admin() and created_by = auth.uid());

drop policy if exists "Only SUREX admins can update free bet codes" on public.free_bet_codes;
create policy "Only SUREX admins can update free bet codes"
on public.free_bet_codes for update to authenticated
using (public.is_manual_pick_admin())
with check (public.is_manual_pick_admin());

drop policy if exists "Only SUREX admins can delete free bet codes" on public.free_bet_codes;
create policy "Only SUREX admins can delete free bet codes"
on public.free_bet_codes for delete to authenticated
using (public.is_manual_pick_admin());

grant select on public.free_bet_codes to anon, authenticated;
grant insert, update, delete on public.free_bet_codes to authenticated;
