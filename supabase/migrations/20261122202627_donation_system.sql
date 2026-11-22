-- Donation system (Donation DB design §2–§3): tables, allergen seed, photo bucket and submit_donation.
-- Rows are created only through submit_donation; the app can read but never write these tables directly.

-- 1. allergens: fixed tag list (Health Canada priority allergens)
create table public.allergens (
  code text primary key,
  label text not null,
  sort_order smallint not null default 0
);

insert into public.allergens (code, label, sort_order) values
  ('peanuts',              'Peanuts',                  1),
  ('tree_nuts',            'Tree nuts',                2),
  ('sesame',               'Sesame',                   3),
  ('milk',                 'Milk',                     4),
  ('eggs',                 'Eggs',                     5),
  ('fish',                 'Fish',                     6),
  ('crustaceans_molluscs', 'Crustaceans and molluscs', 7),
  ('soy',                  'Soy',                      8),
  ('wheat_triticale',      'Wheat and triticale',      9),
  ('mustard',              'Mustard',                 10),
  ('sulphites',            'Sulphites',               11),
  ('gluten',               'Gluten',                  12);

-- 2. donations: a donated food item (the Food Item concept)
create table public.donations (
  id uuid primary key, -- created on the phone (crypto.randomUUID()) so a retried upload can't duplicate
  donor_id uuid references public.profiles (id) on delete set null,
  food_type_id uuid references public.food_type (id) on delete set null,
  item_name text not null check (char_length(item_name) between 1 and 80),
  expires_on date not null,
  donated_at timestamptz not null default now()
);
create index donations_donor_id_idx on public.donations (donor_id);
create index donations_food_type_id_idx on public.donations (food_type_id);
create index donations_expires_on_idx on public.donations (expires_on);
create index donations_donated_at_idx on public.donations (donated_at desc);

-- 3. donation_photos: 1–2 food, at most 1 nutrition label, exactly 1 expiry (counts checked in submit_donation,
-- because the expiry cleanup job deletes these rows)
create table public.donation_photos (
  id uuid primary key default gen_random_uuid(),
  donation_id uuid not null references public.donations (id) on delete cascade,
  kind text not null check (kind in ('food', 'nutrition_label', 'expiry')),
  path text not null unique, -- Storage path: {user_id}/{donation_id}/{kind}-{n}.jpg
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);
create index donation_photos_donation_id_idx on public.donation_photos (donation_id);

-- 4. donation_allergens: allergen tags on each donation
create table public.donation_allergens (
  donation_id uuid not null references public.donations (id) on delete cascade,
  allergen_code text not null references public.allergens (code) on delete restrict,
  primary key (donation_id, allergen_code)
);
create index donation_allergens_allergen_code_idx on public.donation_allergens (allergen_code);

-- 5. nutrition_facts: per 100 g / 100 mL in Open Food Facts units (grams for mg nutrients).
-- NULL means not provided; a missing value is never stored as 0.
create table public.nutrition_facts (
  donation_id uuid primary key references public.donations (id) on delete cascade,
  barcode text check (barcode ~ '^[0-9]{8,14}$'),
  source text not null check (source in ('open_food_facts', 'manual')),
  edited_by_donor boolean not null default false,
  off_last_modified timestamptz,
  serving_size text,
  serving_quantity numeric(7,1) check (serving_quantity > 0),
  serving_quantity_unit text check (serving_quantity_unit in ('g', 'ml')),
  energy_kcal_100g numeric(6,1) not null check (energy_kcal_100g >= 0),
  fat_100g numeric(6,2) not null check (fat_100g >= 0),
  saturated_fat_100g numeric(6,2) not null check (saturated_fat_100g >= 0),
  trans_fat_100g numeric(6,2) check (trans_fat_100g >= 0),
  carbohydrates_100g numeric(6,2) not null check (carbohydrates_100g >= 0),
  fiber_100g numeric(6,2) check (fiber_100g >= 0),
  sugars_100g numeric(6,2) not null check (sugars_100g >= 0),
  proteins_100g numeric(6,2) not null check (proteins_100g >= 0),
  cholesterol_100g numeric(9,5) check (cholesterol_100g >= 0),
  sodium_100g numeric(9,5) not null check (sodium_100g >= 0),
  potassium_100g numeric(9,5) check (potassium_100g >= 0),
  calcium_100g numeric(9,5) check (calcium_100g >= 0),
  iron_100g numeric(9,5) check (iron_100g >= 0),
  extra_nutrients jsonb not null default '{}',
  created_at timestamptz not null default now(),
  -- manual rows need a serving size, because their values are converted with it
  check (source = 'open_food_facts' or serving_quantity is not null),
  -- serving amount and unit are set together
  check ((serving_quantity is null) = (serving_quantity_unit is null))
);

-- 6. RLS: logged-in users can read everything; no write policies (inserts go through submit_donation)
alter table public.allergens enable row level security;
alter table public.donations enable row level security;
alter table public.donation_photos enable row level security;
alter table public.donation_allergens enable row level security;
alter table public.nutrition_facts enable row level security;

create policy "Logged-in users read allergens" on public.allergens
  for select to authenticated using (true);
create policy "Logged-in users read donations" on public.donations
  for select to authenticated using (true);
create policy "Logged-in users read donation photos" on public.donation_photos
  for select to authenticated using (true);
create policy "Logged-in users read donation allergens" on public.donation_allergens
  for select to authenticated using (true);
create policy "Logged-in users read nutrition facts" on public.nutrition_facts
  for select to authenticated using (true);

-- this project doesn't auto-grant tables to the API roles (see CLAUDE.md)
grant select on public.allergens, public.donations, public.donation_photos,
  public.donation_allergens, public.nutrition_facts to authenticated;

-- 7. Storage: private donation-photos bucket at {user_id}/{donation_id}/{kind}-{n}.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('donation-photos', 'donation-photos', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

create policy "donation-photos: logged-in users read" on storage.objects
  for select to authenticated
  using (bucket_id = 'donation-photos');
create policy "donation-photos: users upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'donation-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- update is needed because uploads use upsert so retries overwrite
create policy "donation-photos: users overwrite own files" on storage.objects
  for update to authenticated
  using (bucket_id = 'donation-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'donation-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "donation-photos: users delete own files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'donation-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 8. submit_donation: the only way the app creates donations (payload format: frontend spec §8.4).
-- Runs in one transaction; errors the app branches on carry a hint ('expired', 'food_type_missing').
create or replace function public.submit_donation(payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := nullif(payload->>'id', '')::uuid;
  v_item_name text := btrim(coalesce(payload->>'item_name', ''));
  v_food_type_id uuid := nullif(payload->>'food_type_id', '')::uuid;
  v_expires_on date := nullif(payload->>'expires_on', '')::date;
  v_photos jsonb := coalesce(payload->'photos', '[]'::jsonb);
  v_allergens jsonb := coalesce(payload->'allergen_codes', '[]'::jsonb);
  v_nf jsonb := payload->'nutrition_facts';
  v_path_prefix text;
  v_require_nutritions boolean;
  v_food_count int;
  v_label_count int;
  v_expiry_count int;
  v_invalid_count int;
begin
  if v_uid is null then
    raise exception 'You need to be logged in to donate.';
  end if;
  if v_id is null then
    raise exception 'Missing donation id.';
  end if;

  -- 1. retries are safe: return the existing donation unchanged
  if exists (select 1 from public.donations where id = v_id and donor_id = v_uid) then
    return v_id;
  end if;

  -- 2. expiry date is today or later in campus time
  if v_expires_on is null or v_expires_on < (now() at time zone 'America/Vancouver')::date then
    raise exception using message = 'This item expired before it could be uploaded.', hint = 'expired';
  end if;

  -- 3. food type exists; read whether its category requires nutrition facts
  select c.require_nutritions into v_require_nutritions
  from public.food_type t
  join public.food_category c on c.id = t.category_id
  where t.id = v_food_type_id;
  if not found then
    raise exception using message = 'This food type was removed – please choose another.', hint = 'food_type_missing';
  end if;

  -- title
  if char_length(v_item_name) not between 1 and 80 then
    raise exception 'Give the item a title of 1 to 80 characters.';
  end if;

  -- 4. photo counts and paths ({auth.uid()}/{id}/...)
  if jsonb_typeof(v_photos) <> 'array' or jsonb_typeof(v_allergens) <> 'array' then
    raise exception 'Photos and allergens must be lists.';
  end if;
  v_path_prefix := v_uid::text || '/' || v_id::text || '/';
  select
    count(*) filter (where p->>'kind' = 'food'),
    count(*) filter (where p->>'kind' = 'nutrition_label'),
    count(*) filter (where p->>'kind' = 'expiry'),
    count(*) filter (
      where coalesce(p->>'kind', '') not in ('food', 'nutrition_label', 'expiry')
         or left(coalesce(p->>'path', ''), length(v_path_prefix)) <> v_path_prefix
    )
  into v_food_count, v_label_count, v_expiry_count, v_invalid_count
  from jsonb_array_elements(v_photos) as p;

  if v_invalid_count > 0 then
    raise exception 'Some photos are invalid. Please retake them and try again.';
  end if;
  if v_food_count not between 1 and 2 or v_label_count > 1 or v_expiry_count <> 1 then
    raise exception 'Add 1–2 food photos, an expiry date photo, and at most one nutrition facts photo.';
  end if;

  -- 5. nutrition facts required for some categories
  if v_nf is not null and jsonb_typeof(v_nf) = 'null' then
    v_nf := null;
  end if;
  if v_require_nutritions and v_nf is null then
    raise exception 'Nutrition facts are required for this food type.';
  end if;

  -- 6. insert the donation and all its rows
  insert into public.donations (id, donor_id, food_type_id, item_name, expires_on)
  values (v_id, v_uid, v_food_type_id, v_item_name, v_expires_on);

  insert into public.donation_photos (donation_id, kind, path, sort_order)
  select v_id, p->>'kind', p->>'path', coalesce((p->>'sort_order')::smallint, 0)
  from jsonb_array_elements(v_photos) as p;

  -- unknown allergen codes fail on the foreign key and roll everything back
  insert into public.donation_allergens (donation_id, allergen_code)
  select distinct v_id, code
  from jsonb_array_elements_text(v_allergens) as code;

  if v_nf is not null then
    insert into public.nutrition_facts (
      donation_id, barcode, source, edited_by_donor, off_last_modified,
      serving_size, serving_quantity, serving_quantity_unit,
      energy_kcal_100g, fat_100g, saturated_fat_100g, trans_fat_100g,
      carbohydrates_100g, fiber_100g, sugars_100g, proteins_100g,
      cholesterol_100g, sodium_100g, potassium_100g, calcium_100g, iron_100g,
      extra_nutrients
    ) values (
      v_id,
      nullif(v_nf->>'barcode', ''),
      v_nf->>'source',
      coalesce((v_nf->>'edited_by_donor')::boolean, false),
      (v_nf->>'off_last_modified')::timestamptz,
      nullif(v_nf->>'serving_size', ''),
      (v_nf->>'serving_quantity')::numeric,
      v_nf->>'serving_quantity_unit',
      (v_nf->>'energy_kcal_100g')::numeric,
      (v_nf->>'fat_100g')::numeric,
      (v_nf->>'saturated_fat_100g')::numeric,
      (v_nf->>'trans_fat_100g')::numeric,
      (v_nf->>'carbohydrates_100g')::numeric,
      (v_nf->>'fiber_100g')::numeric,
      (v_nf->>'sugars_100g')::numeric,
      (v_nf->>'proteins_100g')::numeric,
      (v_nf->>'cholesterol_100g')::numeric,
      (v_nf->>'sodium_100g')::numeric,
      (v_nf->>'potassium_100g')::numeric,
      (v_nf->>'calcium_100g')::numeric,
      (v_nf->>'iron_100g')::numeric,
      coalesce(v_nf->'extra_nutrients', '{}'::jsonb)
    );
  end if;

  -- Deferred (DB design §5): reset the food type's vote count here once the voting design is settled.
  -- Expiry cleanup (pg_cron) and voter notifications are separate, later work.
  return v_id;
end;
$$;

revoke execute on function public.submit_donation(jsonb) from public, anon;
grant execute on function public.submit_donation(jsonb) to authenticated;
