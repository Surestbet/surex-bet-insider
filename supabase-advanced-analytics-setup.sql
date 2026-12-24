-- SUREX BET INSIDER: advanced anonymous traffic analytics
-- Run once in Supabase Dashboard > SQL Editor > New query.
-- Uses existing visitor_analytics_events; does not collect names, emails or IP addresses.

create or replace function public.get_surex_advanced_analytics(p_days integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_days integer := case when p_days in (7,30,90,365) then p_days else 30 end;
  v_start date;
  result jsonb;
begin
  if not public.is_manual_pick_admin() then
    raise exception 'Not authorised to view advanced analytics';
  end if;

  v_start := (now() at time zone 'Africa/Lagos')::date - (v_days - 1);

  select jsonb_build_object(
    'visitors', coalesce((select count(distinct visitor_id) from public.visitor_analytics_events where created_at >= (v_start::timestamp at time zone 'Africa/Lagos')),0),
    'page_views', coalesce((select count(*) from public.visitor_analytics_events where event_type='page_view' and created_at >= (v_start::timestamp at time zone 'Africa/Lagos')),0),
    'sessions', coalesce((select count(distinct session_id) from public.visitor_analytics_events where created_at >= (v_start::timestamp at time zone 'Africa/Lagos')),0),
    'views_per_session', coalesce((select round(count(*)::numeric / nullif(count(distinct session_id),0),2) from public.visitor_analytics_events where event_type='page_view' and created_at >= (v_start::timestamp at time zone 'Africa/Lagos')),0),
    'daily_trend', coalesce((
      select jsonb_agg(jsonb_build_object('day',d.day,'page_views',coalesce(a.page_views,0),'visitors',coalesce(a.visitors,0),'sessions',coalesce(a.sessions,0)) order by d.day)
      from generate_series(v_start::timestamp,(now() at time zone 'Africa/Lagos')::date::timestamp,interval '1 day') as d(day)
      left join (
        select (created_at at time zone 'Africa/Lagos')::date as day,
          count(*) filter (where event_type='page_view') as page_views,
          count(distinct visitor_id) as visitors,
          count(distinct session_id) as sessions
        from public.visitor_analytics_events
        where created_at >= (v_start::timestamp at time zone 'Africa/Lagos')
        group by (created_at at time zone 'Africa/Lagos')::date
      ) a on a.day=d.day::date
    ),'[]'::jsonb),
    'top_pages', coalesce((
      select jsonb_agg(jsonb_build_object('page_path',q.page_path,'views',q.views) order by q.views desc)
      from (select page_path,count(*) as views from public.visitor_analytics_events where event_type='page_view' and created_at >= (v_start::timestamp at time zone 'Africa/Lagos') group by page_path order by views desc limit 10) q
    ),'[]'::jsonb),
    'peak_day', (
      select jsonb_build_object('day',q.day,'page_views',q.page_views)
      from (select (created_at at time zone 'Africa/Lagos')::date as day,count(*) as page_views from public.visitor_analytics_events where event_type='page_view' and created_at >= (v_start::timestamp at time zone 'Africa/Lagos') group by 1 order by page_views desc,day desc limit 1) q
    )
  ) into result;
  return result;
end;
$$;

revoke all on function public.get_surex_advanced_analytics(integer) from public, anon;
grant execute on function public.get_surex_advanced_analytics(integer) to authenticated;
