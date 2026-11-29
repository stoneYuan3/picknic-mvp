-- Voting (App Context "Voting System", DB design §2 and §5, #doc/assets/new-ui-examples/voting/notes.txt):
-- one vote per user per campus day, cast only through cast_vote. Each vote is a row in votes; when a food type
-- receives a donation its vote rows are deleted ("your vote clears when someone donates this item"). The daily
-- limit lives on the profile (last_voted_on), so clearing rows never lets anyone vote twice in a day, and
-- last_voted_food_type_id keeps today's pick for the UI even after it's cleared.
-- Non-destructive: new columns, one new table, two functions and a trigger; nothing existing changes.

-- 1. Food type details shown on the food type page
alter table public.food_type
  add column dietary text check (dietary in ('plant_based', 'contains_animal_product')),
  add column donation_standard text not null default 'Unopened, sealed and before the best-before date';

-- Seeded types. Protein bars (usually whey or milk) and instant meals (often meat or egg flavouring) are marked
-- as containing animal products: the safer label for vegans.
update public.food_type set dietary = 'contains_animal_product'
where created_by is null and name in (
  'Ground Pork', 'Pork Rib', 'Ground Beef', 'Beef Steak', 'Chicken Thighs', 'Chicken Breast', 'Egg',
  'Salmon', 'Basa Fish', 'Shrimp', 'Milk', 'Yogurt', 'Cheese', 'Butter',
  'Protein Bars', 'Instant Noodle', 'Instant Rice Bowl'
);
update public.food_type set dietary = 'plant_based'
where created_by is null and name in ('Dried Fruits', 'Mixed Nuts', 'Oat Milk', 'Coconut Milk', 'Orange Juice');

update public.food_type set donation_standard = 'Unopened, sealed, kept refrigerated, before the best-before date'
where created_by is null and name in (
  'Ground Pork', 'Pork Rib', 'Ground Beef', 'Beef Steak', 'Chicken Thighs', 'Chicken Breast', 'Egg',
  'Salmon', 'Basa Fish', 'Shrimp', 'Milk', 'Yogurt', 'Cheese', 'Butter', 'Orange Juice'
);

-- 2. Today's pick on the profile. Users can't write it: their only column privilege is update (nickname).
alter table public.profiles
  add column last_voted_food_type_id uuid references public.food_type (id) on delete set null;

-- 3. One row per vote
create table public.votes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  food_type_id uuid not null references public.food_type (id) on delete cascade,
  voted_on date not null, -- campus day (America/Vancouver)
  created_at timestamptz not null default now()
);
create index votes_food_type_id_idx on public.votes (food_type_id);
create index votes_user_id_idx on public.votes (user_id);
alter table public.votes enable row level security;

create policy "Users read own votes" on public.votes
  for select to authenticated using (user_id = (select auth.uid()));

-- Rows are written only by cast_vote and deleted only by the donations trigger
grant select on public.votes to authenticated;

-- 4. Cast today's vote. Errors the app branches on carry a hint ('already_voted', 'food_type_missing').
create or replace function public.cast_vote(p_food_type_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'America/Vancouver')::date;
  v_last_voted_on date;
begin
  if v_uid is null then
    raise exception 'Sign in to vote.';
  end if;

  -- Lock the profile row so two quick taps can't both get past the daily check
  select last_voted_on into v_last_voted_on from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'Profile not found.';
  end if;
  if v_last_voted_on = v_today then
    raise exception using message = 'You''ve already voted today.', hint = 'already_voted';
  end if;

  if not exists (select 1 from public.food_type where id = p_food_type_id) then
    raise exception using message = 'This food type was removed – please choose another.', hint = 'food_type_missing';
  end if;

  insert into public.votes (user_id, food_type_id, voted_on) values (v_uid, p_food_type_id, v_today);
  update public.profiles
    set last_voted_on = v_today, last_voted_food_type_id = p_food_type_id
    where id = v_uid;
end;
$$;

revoke execute on function public.cast_vote(uuid) from public, anon;
grant execute on function public.cast_vote(uuid) to authenticated;

-- 5. Current vote count per food type (votes since its last donation), without voter identities.
-- For the donation page's "Student Picks" (UI overhaul step 3); the Vote page doesn't show counts.
create or replace function public.food_type_vote_counts()
returns table (food_type_id uuid, votes integer)
language sql
stable
security definer
set search_path = ''
as $$
  select v.food_type_id, count(*)::integer from public.votes v group by v.food_type_id;
$$;

revoke execute on function public.food_type_vote_counts() from public, anon;
grant execute on function public.food_type_vote_counts() to authenticated;

-- 6. A donation clears its food type's votes (DB design §5). The voters' daily limit and today's pick stay on
-- their profiles. When voter notifications ("your pick was donated") are built, notify first – they need these
-- rows – then clear.
create or replace function public.clear_votes_on_donation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.food_type_id is not null then
    delete from public.votes where food_type_id = new.food_type_id;
  end if;
  return new;
end;
$$;

revoke execute on function public.clear_votes_on_donation() from public, anon, authenticated;

create trigger donations_clear_votes
  after insert on public.donations
  for each row execute function public.clear_votes_on_donation();
