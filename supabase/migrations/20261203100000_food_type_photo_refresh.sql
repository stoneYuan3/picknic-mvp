-- Official food types refreshed from the new product photo batch (#doc/assets/voting images-20261201T233007Z-1-001):
-- 7 types get a new photo, 5 new types (and 2 new categories) are added, and official types without a photo are
-- hidden for now. Non-destructive and safe to re-run: nothing is deleted, so votes and past donations stay linked.
-- Student-created types are not touched. Must land on master first, like the other shared migrations.
--
-- One-off: upload the 12 JPGs in #doc/assets/food-types/*.jpg to the public food-type-photos bucket under
-- official/ (Storage in the dashboard), before or together with this migration, or those tiles show no photo.

-- 1. Hidden types stay in the database but the app leaves them out (fetchCatalog in src/hooks/use-food-catalog.ts).
-- Set hidden = false to bring one back. Users can't change it: their only column privileges are name, category and photo.
alter table public.food_type add column if not exists hidden boolean not null default false;

-- 2. New categories
insert into public.food_category (name, require_nutritions) values
  ('Bakery',       true),
  ('Frozen Foods', true)
on conflict (name) do nothing;

-- 3. New photos for existing official types (photo files named after the type's slug)
update public.food_type t
set photo_path = 'official/' || p.slug || '.jpg'
from (values
  ('Chicken Breast', 'chicken-breast'),
  ('Egg',            'egg'),
  ('Dried Fruits',   'dried-fruits'),
  ('Mixed Nuts',     'mixed-nuts'),
  ('Oat Milk',       'oat-milk'),
  ('Orange Juice',   'orange-juice'),
  ('Pasta',          'pasta')
) as p(name, slug)
where t.created_by is null and t.name = p.name;

-- 4. New official types. Dietary labels lean safe for vegans (honey, egg, milk count as animal products).
-- on conflict: skipped if a type with the same name already exists (names are unique, case-insensitive)
insert into public.food_type (name, category_id, photo_path, dietary, donation_standard)
select n.name, c.id, 'official/' || n.slug || '.jpg', n.dietary, n.standard
from (values
  ('Cottage Cheese', 'Dairy',        'cottage-cheese', 'contains_animal_product',
     'Unopened, sealed, kept refrigerated, before the best-before date'),
  ('Granola Bar',    'Snacks',       'granola-bar',    'contains_animal_product',
     'Unopened, sealed and before the best-before date'),
  ('Muffins',        'Bakery',       'muffins',        'contains_animal_product',
     'Unopened, sealed and before the best-before date'),
  ('Frozen Veg Mix', 'Frozen Foods', 'frozen-veg-mix', 'plant_based',
     'Unopened, sealed, kept frozen, before the best-before date'),
  ('Ice Cream',      'Frozen Foods', 'ice-cream',      'contains_animal_product',
     'Unopened, sealed, kept frozen, before the best-before date')
) as n(name, category, slug, dietary, standard)
join public.food_category c on c.name = n.category
on conflict do nothing;

-- 5. Official types with a photo stay visible; every other official type is hidden for now
update public.food_type
set hidden = name not in (
  'Chicken Breast', 'Egg', 'Dried Fruits', 'Mixed Nuts', 'Oat Milk', 'Orange Juice', 'Pasta',
  'Cottage Cheese', 'Granola Bar', 'Muffins', 'Frozen Veg Mix', 'Ice Cream'
)
where created_by is null;
