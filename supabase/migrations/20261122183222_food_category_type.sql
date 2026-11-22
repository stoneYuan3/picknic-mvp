-- 1. food_category: seeded groups of food types; decides whether nutrition facts are required
create table public.food_category (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  require_nutritions boolean not null
);
alter table public.food_category enable row level security;

create policy "Logged-in users read categories" on public.food_category
  for select to authenticated using (true);

-- read-only from the app: rows come only from migrations
revoke insert, update, delete on public.food_category from anon, authenticated;

-- 2. food_type: brandless food people vote for; official (seeded) or custom (user-created)
create table public.food_type (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category_id uuid not null references public.food_category (id) on delete restrict,
  photo_path text,
  created_by uuid references public.profiles (id) on delete cascade, -- NULL = official type
  is_official boolean generated always as (created_by is null) stored,
  created_at timestamptz not null default now()
);
create index food_type_category_id_idx on public.food_type (category_id);
create index food_type_created_by_idx on public.food_type (created_by);
alter table public.food_type enable row level security;

create policy "Logged-in users read food types" on public.food_type
  for select to authenticated using (true);
create policy "Users create own custom food types" on public.food_type
  for insert to authenticated with check (created_by = (select auth.uid()));
create policy "Users update own custom food types" on public.food_type
  for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));
create policy "Users delete own custom food types" on public.food_type
  for delete to authenticated using (created_by = (select auth.uid()));

-- users may change only these columns on their own custom types (never created_by or id)
revoke update on public.food_type from anon, authenticated;
grant update (name, category_id, photo_path) on public.food_type to authenticated;
