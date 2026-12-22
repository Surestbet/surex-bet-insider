-- SUREX BET INSIDER: shared manual picks database
-- Run this entire file in Supabase Dashboard > SQL Editor > New query.

create table if not exists public.manual_pick_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.manual_picks (
  id uuid primary key default gen_random_uuid(),
  home_team text not null,
  away_team text not null,
  competition text not null default 'Football',
  kickoff_date date not null,
  kickoff_time time not null,
  selection text not null,
  risk_level text not null check (risk_level in ('Low', 'Medium', 'High')),
  analysis text not null,
  published boolean not null default true,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Automatically authorise only the confirmed SUREX administrator email.
-- The visitor must still verify ownership of this email through Supabase Auth.
insert into public.manual_pick_admins (user_id)
select id from auth.users
where lower(email) = 'christopherosaretinosifo@gmail.com'
on conflict (user_id) do nothing;

create or replace function public.register_surex_manual_pick_admin()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if lower(new.email) = 'christopherosaretinosifo@gmail.com' then
    insert into public.manual_pick_admins (user_id)
    values (new.id)
    on conflict (user_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_surex_manual_pick_admin_created on auth.users;
create trigger on_surex_manual_pick_admin_created
after insert or update of email on auth.users
for each row execute function public.register_surex_manual_pick_admin();


create or replace function public.is_manual_pick_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.manual_pick_admins
    where user_id = auth.uid()
  );
$$;

alter table public.manual_pick_admins enable row level security;
alter table public.manual_picks enable row level security;

drop policy if exists "Admins can read their own admin record" on public.manual_pick_admins;
create policy "Admins can read their own admin record"
on public.manual_pick_admins for select to authenticated
using (user_id = auth.uid());

drop policy if exists "Visitors can read published manual picks" on public.manual_picks;
create policy "Visitors can read published manual picks"
on public.manual_picks for select to anon, authenticated
using (published = true or public.is_manual_pick_admin());

drop policy if exists "Only admins can add manual picks" on public.manual_picks;
create policy "Only admins can add manual picks"
on public.manual_picks for insert to authenticated
with check (public.is_manual_pick_admin() and created_by = auth.uid());

drop policy if exists "Only admins can edit manual picks" on public.manual_picks;
create policy "Only admins can edit manual picks"
on public.manual_picks for update to authenticated
using (public.is_manual_pick_admin())
with check (public.is_manual_pick_admin());

drop policy if exists "Only admins can delete manual picks" on public.manual_picks;
create policy "Only admins can delete manual picks"
on public.manual_picks for delete to authenticated
using (public.is_manual_pick_admin());

grant select on public.manual_picks to anon, authenticated;
grant insert, update, delete on public.manual_picks to authenticated;
grant select on public.manual_pick_admins to authenticated;
revoke all on function public.is_manual_pick_admin() from public;
grant execute on function public.is_manual_pick_admin() to authenticated;

-- The administrator email above is automatically added to the admin allowlist
-- when that email signs up or already exists in Supabase Auth.
