-- SUREX BET INSIDER: member profile username editing
-- Run once in Supabase Dashboard > SQL Editor > New query.
-- Safe for existing accounts and preserves the current administrator role.

-- Ensure every existing Auth user has a community profile.
insert into public.community_profiles(id, username, role)
select
  u.id,
  case
    when lower(coalesce(u.email,''))='christopherosaretinosifo@gmail.com' then 'admin'
    else 'member_' || substr(replace(u.id::text,'-',''),1,10)
  end,
  case when lower(coalesce(u.email,''))='christopherosaretinosifo@gmail.com' then 'admin' else 'member' end
from auth.users u
left join public.community_profiles p on p.id=u.id
where p.id is null
on conflict (id) do nothing;

-- Prevent members from changing their account ID or privilege level.
create or replace function public.guard_surex_profile_update()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
begin
  if auth.uid() is not null then
    if new.id is distinct from old.id then
      raise exception 'Profile account ID cannot be changed.';
    end if;
    if new.role is distinct from old.role then
      raise exception 'Profile role cannot be changed.';
    end if;
  end if;
  new.username := lower(trim(new.username));
  if new.username !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'Username must contain 3 to 20 letters, numbers or underscores.';
  end if;
  if new.username='admin' and new.role<>'admin' then
    raise exception 'That username is reserved.';
  end if;
  if old.role='admin' and new.username<>'admin' then
    raise exception 'The administrator username is reserved.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_surex_profile_update on public.community_profiles;
create trigger guard_surex_profile_update
before update on public.community_profiles
for each row execute function public.guard_surex_profile_update();

alter table public.community_profiles enable row level security;
drop policy if exists "Members can update their own username" on public.community_profiles;
create policy "Members can update their own username"
on public.community_profiles
for update to authenticated
using (id=auth.uid())
with check (id=auth.uid());

grant select on public.community_profiles to authenticated;
grant update(username) on public.community_profiles to authenticated;
