-- SUREX BET INSIDER: anonymous visitor analytics
-- Run this entire script in Supabase Dashboard > SQL Editor > New query.
-- Records anonymous browser IDs, page paths and visit times only; no names, emails or IP addresses.

create table if not exists public.visitor_analytics_events (
  id bigint generated always as identity primary key,
  visitor_id text not null check (char_length(visitor_id) between 8 and 100),
  session_id text not null check (char_length(session_id) between 8 and 100),
  event_type text not null check (event_type in ('page_view','heartbeat')),
  page_path text not null default '/',
  is_new_visitor boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists visitor_analytics_created_at_idx on public.visitor_analytics_events (created_at desc);
create index if not exists visitor_analytics_visitor_idx on public.visitor_analytics_events (visitor_id);
create index if not exists visitor_analytics_event_type_idx on public.visitor_analytics_events (event_type, created_at desc);

alter table public.visitor_analytics_events enable row level security;
drop policy if exists "Visitors can record anonymous analytics" on public.visitor_analytics_events;
create policy "Visitors can record anonymous analytics" on public.visitor_analytics_events for insert to anon, authenticated
with check (char_length(visitor_id) between 8 and 100 and char_length(session_id) between 8 and 100 and event_type in ('page_view','heartbeat') and char_length(page_path) between 1 and 300);
drop policy if exists "Admins can read visitor analytics" on public.visitor_analytics_events;
create policy "Admins can read visitor analytics" on public.visitor_analytics_events for select to authenticated using (public.is_manual_pick_admin());
revoke all on public.visitor_analytics_events from anon, authenticated;
grant insert on public.visitor_analytics_events to anon, authenticated;
grant select on public.visitor_analytics_events to authenticated;

create or replace function public.get_surex_visitor_analytics()
returns jsonb language plpgsql security definer set search_path = public
as $$
declare result jsonb;
begin
  if not public.is_manual_pick_admin() then raise exception 'Not authorised to view visitor analytics'; end if;
  select jsonb_build_object(
    'total_visitors',coalesce((select count(distinct visitor_id) from public.visitor_analytics_events),0),
    'new_visitors',coalesce((select count(distinct visitor_id) from public.visitor_analytics_events where is_new_visitor=true),0),
    'returning_visitors',greatest(coalesce((select count(distinct visitor_id) from public.visitor_analytics_events),0)-coalesce((select count(distinct visitor_id) from public.visitor_analytics_events where is_new_visitor=true),0),0),
    'page_views',coalesce((select count(*) from public.visitor_analytics_events where event_type='page_view'),0),
    'live_visitors',coalesce((select count(distinct visitor_id) from public.visitor_analytics_events where created_at>now()-interval '2 minutes'),0),
    'top_pages',coalesce((select jsonb_agg(jsonb_build_object('page_path',q.page_path,'views',q.views) order by q.views desc) from (select page_path,count(*) views from public.visitor_analytics_events where event_type='page_view' group by page_path order by views desc limit 8) q),'[]'::jsonb),
    'recent_visits',coalesce((select jsonb_agg(jsonb_build_object('page_path',q.page_path,'visited_at',q.created_at,'is_new_visitor',q.is_new_visitor) order by q.created_at desc) from (select page_path,created_at,is_new_visitor from public.visitor_analytics_events where event_type='page_view' order by created_at desc limit 25) q),'[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.get_surex_visitor_analytics() from public, anon;
grant execute on function public.get_surex_visitor_analytics() to authenticated;

-- New/returning status uses a browser's local storage. Clearing browser data,
-- private browsing, or changing devices may count a returning person as new.
-- Live visitors means a browser sent activity in the last two minutes.
