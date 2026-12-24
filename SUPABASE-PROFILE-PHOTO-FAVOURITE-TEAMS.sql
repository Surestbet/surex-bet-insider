-- SUREX BET INSIDER: profile pictures and favourite football teams
-- Run in Supabase Dashboard > SQL Editor. Safe to run more than once.
alter table public.community_profiles
 add column if not exists avatar_url text,
 add column if not exists favorite_teams jsonb not null default '[]'::jsonb;
grant update(username,avatar_url,favorite_teams) on public.community_profiles to authenticated;
grant select on public.community_profiles to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('avatars','avatars',true,3145728,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=3145728,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists "Avatar images are publicly viewable" on storage.objects;
create policy "Avatar images are publicly viewable" on storage.objects for select using(bucket_id='avatars');
drop policy if exists "Members can upload their own avatar" on storage.objects;
create policy "Members can upload their own avatar" on storage.objects for insert to authenticated with check(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Members can update their own avatar" on storage.objects;
create policy "Members can update their own avatar" on storage.objects for update to authenticated using(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Members can delete their own avatar" on storage.objects;
create policy "Members can delete their own avatar" on storage.objects for delete to authenticated using(bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text);
