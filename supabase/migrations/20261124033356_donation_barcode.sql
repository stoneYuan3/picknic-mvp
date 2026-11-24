-- Shared by every donation-flow variation under team review (v1/v2: offline OFF auto-fill; v3: barcode + live
-- Open Food Facts summary). Non-destructive: nothing is dropped except a check constraint and a policy, both
-- replaced by wider versions, so rows from every variation stay valid.

-- 1. Ingredient list photo (v3): a new photo kind
alter table public.donation_photos drop constraint donation_photos_kind_check;
alter table public.donation_photos add constraint donation_photos_kind_check
  check (kind in ('food', 'nutrition_label', 'expiry', 'ingredients'));

-- 2. Barcode on the donation itself (v3 records only a barcode; v1/v2 keep it in nutrition_facts too)
alter table public.donations add column barcode text check (barcode ~ '^[0-9]{8,14}$');

update public.donations d
set barcode = n.barcode
from public.nutrition_facts n
where n.donation_id = d.id and n.barcode is not null;

-- 3. Nicknames show on the Fridge feed and donation pages, so logged-in users can read every profile.
-- Updates stay own-row and nickname-only (column grant in the auth migration).
drop policy "Users read own profile" on public.profiles;
create policy "Logged-in users read profiles" on public.profiles
  for select to authenticated using (true);

-- 4. submit_donation accepts every variation's payload:
--    - barcode from payload.barcode, else nutrition_facts.barcode
--    - expiry photo at most 1 (v3 sends none), ingredients photo at most 1
--    - nutrition facts are no longer required by the server: v1/v2 forms still enforce require_nutritions,
--      v3 never collects them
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
  v_barcode text;
  v_path_prefix text;
  v_food_count int;
  v_label_count int;
  v_expiry_count int;
  v_ingredients_count int;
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

  -- 3. food type exists
  if not exists (select 1 from public.food_type where id = v_food_type_id) then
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
    count(*) filter (where p->>'kind' = 'ingredients'),
    count(*) filter (
      where coalesce(p->>'kind', '') not in ('food', 'nutrition_label', 'expiry', 'ingredients')
         or left(coalesce(p->>'path', ''), length(v_path_prefix)) <> v_path_prefix
    )
  into v_food_count, v_label_count, v_expiry_count, v_ingredients_count, v_invalid_count
  from jsonb_array_elements(v_photos) as p;

  if v_invalid_count > 0 then
    raise exception 'Some photos are invalid. Please retake them and try again.';
  end if;
  if v_food_count not between 1 and 2 or v_label_count > 1 or v_expiry_count > 1 or v_ingredients_count > 1 then
    raise exception 'Add 1–2 food photos, and at most one each of the nutrition facts, ingredients and expiry date photos.';
  end if;

  -- 5. nutrition facts are optional; a JSON null means none
  if v_nf is not null and jsonb_typeof(v_nf) = 'null' then
    v_nf := null;
  end if;

  -- barcode: v3 sends it at the top level, v1/v2 inside nutrition_facts
  v_barcode := coalesce(nullif(payload->>'barcode', ''), nullif(v_nf->>'barcode', ''));
  if v_barcode is not null and v_barcode !~ '^[0-9]{8,14}$' then
    raise exception 'The barcode must be 8 to 14 digits.';
  end if;

  -- 6. insert the donation and all its rows
  insert into public.donations (id, donor_id, food_type_id, item_name, expires_on, barcode)
  values (v_id, v_uid, v_food_type_id, v_item_name, v_expires_on, v_barcode);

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
  return v_id;
end;
$$;

revoke execute on function public.submit_donation(jsonb) from public, anon;
grant execute on function public.submit_donation(jsonb) to authenticated;
