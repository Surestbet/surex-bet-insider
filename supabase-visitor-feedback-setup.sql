-- SUREX BET INSIDER: visitor feedback table
-- Run this entire script in Supabase SQL Editor for project vqdchidrwbfumprwoljz.

create table if not exists public.visitor_feedback (
  id uuid primary key default gen_random_uuid(),
  visitor_name text,
  rating smallint not null check (rating between 1 and 5),
  topic text not null check (char_length(topic) between 1 and 80),
  message text not null check (char_length(message) between 5 and 2000),
  created_at timestamptz not null default now()
);

alter table public.visitor_feedback enable row level security;

drop policy if exists "Anyone can submit visitor feedback" on public.visitor_feedback;
create policy "Anyone can submit visitor feedback"
on public.visitor_feedback
for insert
to anon, authenticated
with check (
  rating between 1 and 5
  and char_length(topic) between 1 and 80
  and char_length(message) between 5 and 2000
  and (visitor_name is null or char_length(visitor_name) <= 80)
);

revoke all on table public.visitor_feedback from anon, authenticated;
grant insert on table public.visitor_feedback to anon, authenticated;

-- Visitors can submit feedback but cannot read, edit, or delete submissions.
