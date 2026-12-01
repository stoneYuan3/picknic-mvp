-- New official food type "Pasta" in a new "Ready to Eat" category. Non-destructive and safe to re-run.
-- Must land on master first, like the other shared migrations (see CLAUDE.md).
--
-- One-off: upload #doc/assets/food-types/pasta.jpg to the public food-type-photos bucket as official/pasta.jpg
-- (Storage in the dashboard). A migration can't upload files; until it's there the tile shows no photo.

-- 1. The category (skipped if it was already added by hand)
insert into public.food_category (name, require_nutritions)
values ('Ready to Eat', true)
on conflict (name) do nothing;

-- 2. The food type. A sealed pasta bowl usually contains cheese or meat, so it's marked as containing animal
-- products (the safer label, as for the other prepared meals) and must be kept cold.
-- on conflict: skipped if a "Pasta" type already exists (names are unique, case-insensitive)
insert into public.food_type (name, category_id, photo_path, dietary, donation_standard)
select 'Pasta', c.id, 'official/pasta.jpg', 'contains_animal_product',
       'Unopened, sealed, kept refrigerated, before the best-before date'
from public.food_category c
where c.name = 'Ready to Eat'
on conflict do nothing;
