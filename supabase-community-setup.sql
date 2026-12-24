-- SUREX BET INSIDER COMMUNITY GROUP
-- Run once in Supabase Dashboard > SQL Editor > New query.
-- Uses Supabase Auth for secure email/password accounts. The admin username is
-- assigned only to the already-authorised administrator email.

create table if not exists public.community_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  role text not null default 'member' check (role in ('member','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 3000),
  created_at timestamptz not null default now()
);

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 1200),
  created_at timestamptz not null default now()
);

create or replace function public.is_surex_community_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.community_profiles where id=auth.uid() and role='admin'); $$;

create or replace function public.create_surex_community_profile()
returns trigger language plpgsql security definer set search_path=public,auth
as $$
declare requested_name text;
begin
  requested_name := lower(trim(coalesce(new.raw_user_meta_data->>'username','')));
  if lower(coalesce(new.email,''))='christopherosaretinosifo@gmail.com' then
    insert into public.community_profiles(id,username,role)
    values(new.id,'admin','admin')
    on conflict(id) do update set username='admin',role='admin';
  elsif requested_name ~ '^[a-z0-9_]{3,20}$' and requested_name <> 'admin' then
    insert into public.community_profiles(id,username,role)
    values(new.id,requested_name,'member')
    on conflict(id) do nothing;
  else
    insert into public.community_profiles(id,username,role)
    values(new.id,'member_'||substr(replace(new.id::text,'-',''),1,10),'member')
    on conflict(id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_surex_community_user_created on auth.users;
create trigger on_surex_community_user_created
after insert or update of email,raw_user_meta_data on auth.users
for each row execute function public.create_surex_community_profile();

-- Register existing administrator account if it already exists.
insert into public.community_profiles(id,username,role)
select id,'admin','admin' from auth.users
where lower(email)='christopherosaretinosifo@gmail.com'
on conflict(id) do update set username='admin',role='admin';

alter table public.community_profiles enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;

drop policy if exists "Community profiles are public" on public.community_profiles;
create policy "Community profiles are public" on public.community_profiles
for select to anon,authenticated using (true);

drop policy if exists "Members can read community posts" on public.community_posts;
create policy "Members can read community posts" on public.community_posts
for select to anon,authenticated using (true);

drop policy if exists "Signed in members can publish posts" on public.community_posts;
create policy "Signed in members can publish posts" on public.community_posts
for insert to authenticated with check (
  user_id=auth.uid() and exists(select 1 from public.community_profiles p where p.id=auth.uid())
);

drop policy if exists "Authors and admin can delete posts" on public.community_posts;
create policy "Authors and admin can delete posts" on public.community_posts
for delete to authenticated using (user_id=auth.uid() or public.is_surex_community_admin());

drop policy if exists "Members can read comments" on public.community_comments;
create policy "Members can read comments" on public.community_comments
for select to anon,authenticated using (true);

drop policy if exists "Signed in members can comment" on public.community_comments;
create policy "Signed in members can comment" on public.community_comments
for insert to authenticated with check (
  user_id=auth.uid() and exists(select 1 from public.community_profiles p where p.id=auth.uid())
);

drop policy if exists "Authors and admin can delete comments" on public.community_comments;
create policy "Authors and admin can delete comments" on public.community_comments
for delete to authenticated using (user_id=auth.uid() or public.is_surex_community_admin());

grant select on public.community_profiles to anon,authenticated;
grant select on public.community_posts,public.community_comments to anon,authenticated;
grant insert,delete on public.community_posts,public.community_comments to authenticated;
revoke insert,update,delete on public.community_profiles from anon,authenticated;
revoke all on function public.is_surex_community_admin() from public;
grant execute on function public.is_surex_community_admin() to anon,authenticated;
