-- Run this once in Supabase Dashboard > SQL Editor.
create table if not exists public.wordly_sync_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{"sets":[],"currentSetId":null}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.wordly_sync_data enable row level security;

drop policy if exists "Users can read their own Wordly data" on public.wordly_sync_data;
create policy "Users can read their own Wordly data"
  on public.wordly_sync_data for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own Wordly data" on public.wordly_sync_data;
create policy "Users can insert their own Wordly data"
  on public.wordly_sync_data for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own Wordly data" on public.wordly_sync_data;
create policy "Users can update their own Wordly data"
  on public.wordly_sync_data for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.wordly_sync_data to authenticated;
revoke all on public.wordly_sync_data from anon;
