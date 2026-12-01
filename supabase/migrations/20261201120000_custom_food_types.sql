-- Custom food types: users "Request" a food type from the Vote or Donation tab (photo, name, category, dietary,
-- donation standard). Inserting food_type rows is already allowed (RLS + grant); this adds the photo upload and
-- some limits. Non-destructive: new policies, checks (not valid) and an index; must land on master first.

-- 1. Photos go to the public food-type-photos bucket under custom/<user id>/<food type id>.jpg
create policy "food-type-photos: users upload own custom photos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'food-type-photos'
    and (storage.foldername(name))[1] = 'custom'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

-- Used to clean up when the food type row can't be created after the upload
create policy "food-type-photos: users delete own custom photos" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'food-type-photos'
    and (storage.foldername(name))[1] = 'custom'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

-- 2. Limits matching the app (src/lib/food-types.ts); not valid, so existing rows aren't rechecked
alter table public.food_type
  add constraint food_type_name_length check (char_length(btrim(name)) between 1 and 40) not valid,
  add constraint food_type_donation_standard_length check (char_length(donation_standard) <= 200) not valid;

-- 3. One type per name regardless of case or spaces, so "milk " can't sit next to "Milk"
create unique index food_type_name_ci_key on public.food_type (lower(btrim(name)));
