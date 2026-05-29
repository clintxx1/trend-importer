-- Trend Importer — Phase 1 schema
-- Run this in the Supabase SQL editor (or via the Supabase CLI).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- trends: one row per uploaded dataset
-- ---------------------------------------------------------------------------
create table if not exists public.trends (
  id           uuid primary key default gen_random_uuid(),
  owner        uuid not null references auth.users (id) on delete cascade,
  name         text not null,
  source_type  text not null check (source_type in ('csv', 'json', 'sqlite')),
  file_path    text not null,                                   -- key in 'trends-raw'
  parsed_path  text not null,                                   -- key in 'trends-parsed'
  share_token  text not null unique default encode(gen_random_bytes(24), 'hex'),
  byte_size    bigint not null default 0,
  series_count int not null default 0,
  summary      jsonb not null default '{}'::jsonb,              -- name/series/timeRange for dashboard list
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '3 days'
);

alter table public.trends enable row level security;

-- Owners can read / create / delete only their own trends.
-- (Embed reads happen server-side with the service-role key, which bypasses RLS
--  and validates the share_token + expiry in application code.)
drop policy if exists owner_select on public.trends;
drop policy if exists owner_insert on public.trends;
drop policy if exists owner_delete on public.trends;

create policy owner_select on public.trends
  for select using (auth.uid() = owner);
create policy owner_insert on public.trends
  for insert with check (auth.uid() = owner);
create policy owner_delete on public.trends
  for delete using (auth.uid() = owner);

create index if not exists trends_owner_created_idx on public.trends (owner, created_at desc);
create index if not exists trends_share_token_idx   on public.trends (share_token);
create index if not exists trends_expires_at_idx     on public.trends (expires_at);

-- ---------------------------------------------------------------------------
-- Storage buckets (private) + per-user write policies
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('trends-raw', 'trends-raw', false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('trends-parsed', 'trends-parsed', false) on conflict do nothing;

-- Authenticated users may write/read/delete only under their own {owner}/ prefix.
-- Path layout: {bucket}/{owner_uuid}/{trend_id}.{ext}
drop policy if exists "trends own raw" on storage.objects;
drop policy if exists "trends own parsed" on storage.objects;

create policy "trends own raw" on storage.objects
  for all to authenticated
  using (bucket_id = 'trends-raw' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'trends-raw' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "trends own parsed" on storage.objects
  for all to authenticated
  using (bucket_id = 'trends-parsed' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'trends-parsed' and (storage.foldername(name))[1] = auth.uid()::text);
