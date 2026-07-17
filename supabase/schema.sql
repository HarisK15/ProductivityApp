-- Lumen — Supabase schema for the real friends backend.
-- Run this in the Supabase SQL editor once, then set VITE_SUPABASE_URL and
-- VITE_SUPABASE_ANON_KEY in your .env. Auth uses email magic links (the default
-- Supabase email provider), so no extra auth setup is required.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Stargazer',
  hue          int  not null default 46,
  friend_code  text unique not null,
  updated_at   timestamptz not null default now()
);

-- The user's published sky + precomputed leaderboard metrics.
create table if not exists public.snapshots (
  user_id        uuid primary key references public.profiles (id) on delete cascade,
  history        jsonb not null default '{}'::jsonb,
  current_streak int   not null default 0,
  best_streak    int   not null default 0,
  total_stars    int   not null default 0,
  week_rate      real  not null default 0,
  updated_at     timestamptz not null default now()
);

-- One row per direction. add_friend() inserts both (A->B and B->A).
create table if not exists public.friendships (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  friend_id  uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id)
);

create table if not exists public.comets (
  id         bigint generated always as identity primary key,
  from_user  uuid not null references public.profiles (id) on delete cascade,
  to_user    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  seen       boolean not null default false
);
alter table public.comets alter column from_user set default auth.uid();

create index if not exists comets_to_user_idx on public.comets (to_user, created_at desc);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles    enable row level security;
alter table public.snapshots   enable row level security;
alter table public.friendships enable row level security;
alter table public.comets      enable row level security;

-- A helper: the set of user ids that are friends of the caller (plus self).
create or replace function public.is_visible(target uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select target = auth.uid()
      or exists (select 1 from friendships f where f.user_id = auth.uid() and f.friend_id = target);
$$;

-- profiles: you can read yourself and your friends; write only yourself.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select using (public.is_visible(id));
drop policy if exists profiles_upsert on public.profiles;
create policy profiles_upsert on public.profiles for insert with check (id = auth.uid());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update using (id = auth.uid());

-- snapshots: read yourself + friends; write only yourself.
drop policy if exists snapshots_select on public.snapshots;
create policy snapshots_select on public.snapshots for select using (public.is_visible(user_id));
drop policy if exists snapshots_upsert on public.snapshots;
create policy snapshots_upsert on public.snapshots for insert with check (user_id = auth.uid());
drop policy if exists snapshots_update on public.snapshots;
create policy snapshots_update on public.snapshots for update using (user_id = auth.uid());

-- friendships: read/insert your own rows.
drop policy if exists friendships_select on public.friendships;
create policy friendships_select on public.friendships for select using (user_id = auth.uid());
drop policy if exists friendships_insert on public.friendships;
create policy friendships_insert on public.friendships for insert with check (user_id = auth.uid());

-- comets: send from yourself; read/mark ones addressed to you.
drop policy if exists comets_insert on public.comets;
create policy comets_insert on public.comets for insert with check (from_user = auth.uid());
drop policy if exists comets_select on public.comets;
create policy comets_select on public.comets for select using (to_user = auth.uid() or from_user = auth.uid());
drop policy if exists comets_update on public.comets;
create policy comets_update on public.comets for update using (to_user = auth.uid());

-- ---------------------------------------------------------------------------
-- add_friend(code): mutual friendship in one call (bypasses RLS safely).
-- ---------------------------------------------------------------------------
create or replace function public.add_friend(target_code text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  target uuid;
begin
  select id into target from profiles where friend_code = upper(target_code);
  if target is null or target = auth.uid() then
    return false;
  end if;
  insert into friendships (user_id, friend_id) values (auth.uid(), target)
    on conflict do nothing;
  insert into friendships (user_id, friend_id) values (target, auth.uid())
    on conflict do nothing;
  return true;
end;
$$;
