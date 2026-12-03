-- Food catalogue v2 (#doc/draft-2-1202/food-type/Final App Categories (8 Core Categories).docx is the single source
-- of truth): 8 categories and 46 official food types replace everything before, and food types gain calories (one
-- serving) and package_size (typical package). Dietary is no longer used by the app; the column stays so older
-- branches keep working. Plan: #doc/claude-plans/food-type-catalog-v2.md
--
-- DESTRUCTIVE FOR DATA (agreed: it is all test data): every donation, vote, food type (official and custom) and
-- category is deleted. profiles, allowed_email_domains, allergens and push subscriptions are kept. The schema
-- change itself is additive. Must land on master first, like the other shared migrations.
--
-- One-off, by hand (Storage in the dashboard):
--   1. Upload the 6 JPGs in #doc/assets/food-types/v2/ to the public food-type-photos bucket under official/v2/.
--      Every other type has no photo and shows the app's mascot placeholder.
--   2. Optional: empty the now-orphaned files in donation-photos and food-type-photos/custom/ (SQL can't delete
--      Storage objects).
--   3. Push this migration before deploying the app: the app selects the new columns.

-- 1. New columns (official types: our best estimate; custom types: optional)
alter table public.food_type
  add column if not exists calories integer,
  add column if not exists package_size text;

alter table public.food_type
  add constraint food_type_calories_range check (calories between 0 and 5000) not valid,
  add constraint food_type_package_size_length check (char_length(package_size) <= 40) not valid;

-- 2. Wipe the test data, children first
delete from public.donations; -- cascades to donation_photos and the other per-donation tables
delete from public.votes;
update public.profiles set last_voted_food_type_id = null where last_voted_food_type_id is not null;
delete from public.food_type;
delete from public.food_category;

-- 3. Categories. Fresh produce rarely carries a Nutrition Facts table, so it's the only one that doesn't require it.
insert into public.food_category (name, require_nutritions) values
  ('Fresh Produce',              false),
  ('Dairy, Eggs & Alternatives', true),
  ('Ready-to-Eat',               true),
  ('Bakery & Breads',            true),
  ('Pantry & Dry Goods',         true),
  ('Snacks',                     true),
  ('Beverages',                  true),
  ('Frozen Foods',               true);

-- 4. Official food types. The docx's "sealed" / "unopened" qualifiers live in the donation standard.
-- Calories are per serving; package_size is a typical retail package.
insert into public.food_type (name, category_id, photo_path, package_size, calories, donation_standard, hidden)
select t.name, c.id, case when t.photo is null then null else 'official/v2/' || t.photo || '.jpg' end,
       t.package_size, t.calories,
       case t.storage
         when 'cold'   then 'Unopened, sealed, kept refrigerated, before the best-before date'
         when 'frozen' then 'Unopened, sealed, kept frozen, before the best-before date'
         when 'fresh'  then 'Sealed in its original bag or pack, before the best-before date'
         else               'Unopened, sealed and before the best-before date'
       end,
       false
from (values
  -- name,                 category,                     photo,          package_size,          calories, storage
  ('Apples',               'Fresh Produce',              null,           '1.4 kg bag',          95,  'fresh'),
  ('Bananas',              'Fresh Produce',              null,           '1 bunch (about 1 kg)', 105, 'fresh'),
  ('Oranges',              'Fresh Produce',              null,           '1.4 kg bag',          60,  'fresh'),
  ('Potatoes',             'Fresh Produce',              null,           '4.5 kg bag',          110, 'fresh'),
  ('Onions',               'Fresh Produce',              null,           '1.4 kg bag',          45,  'fresh'),
  ('Baby Carrots',         'Fresh Produce',              null,           '454 g bag',           35,  'fresh'),
  ('Bell Peppers',         'Fresh Produce',              null,           '3-pack',              30,  'fresh'),

  ('Milk',                 'Dairy, Eggs & Alternatives', null,           '2 L carton',          130, 'cold'),
  ('Oat Milk',             'Dairy, Eggs & Alternatives', 'oat-milk',     '1 L carton',          120, 'cold'),
  ('Soy Milk',             'Dairy, Eggs & Alternatives', null,           '1.89 L carton',       110, 'cold'),
  ('Yogurt',               'Dairy, Eggs & Alternatives', 'yogurt',       '650 g tub',           150, 'cold'),
  ('Block Cheese',         'Dairy, Eggs & Alternatives', null,           '400 g block',         120, 'cold'),
  ('Butter',               'Dairy, Eggs & Alternatives', null,           '454 g block',         100, 'cold'),
  ('Eggs',                 'Dairy, Eggs & Alternatives', 'eggs',         'Carton of 12',        70,  'cold'),

  ('Sandwiches',           'Ready-to-Eat',               null,           '1 sandwich',          350, 'cold'),
  ('Salads',               'Ready-to-Eat',               null,           '1 bowl',              200, 'cold'),
  ('Wraps',                'Ready-to-Eat',               null,           '1 wrap',              400, 'cold'),
  ('Hummus & Dips',        'Ready-to-Eat',               null,           '227 g tub',           70,  'cold'),
  ('Pasta Bowl',           'Ready-to-Eat',               null,           '1 bowl (300 g)',      400, 'cold'),
  ('Curry',                'Ready-to-Eat',               null,           '1 bowl (300 g)',      350, 'cold'),
  ('Noodles',              'Ready-to-Eat',               null,           '1 cup (85 g)',        380, 'shelf'),

  ('Sliced Bread',         'Bakery & Breads',            'sliced-bread', '675 g loaf',          90,  'shelf'),
  ('Bagels',               'Bakery & Breads',            null,           '6-pack',              250, 'shelf'),
  ('Tortillas',            'Bakery & Breads',            null,           '10-pack',             140, 'shelf'),
  ('Muffins',              'Bakery & Breads',            null,           '4-pack',              380, 'shelf'),
  ('Pita Bread',           'Bakery & Breads',            null,           '6-pack',              165, 'shelf'),

  ('Dry Pasta',            'Pantry & Dry Goods',         null,           '900 g box',           200, 'shelf'),
  ('Rice',                 'Pantry & Dry Goods',         null,           '2 kg bag',            160, 'shelf'),
  ('Canned Beans & Soup',  'Pantry & Dry Goods',         null,           '540 mL can',          220, 'shelf'),
  ('Peanut Butter',        'Pantry & Dry Goods',         null,           '1 kg jar',            190, 'shelf'),
  ('Cereal',               'Pantry & Dry Goods',         null,           '400 g box',           150, 'shelf'),
  ('Sauces & Condiments',  'Pantry & Dry Goods',         null,           '680 mL jar',          70,  'shelf'),

  ('Granola Bars',         'Snacks',                     null,           '6-bar box',           130, 'shelf'),
  ('Chips',                'Snacks',                     null,           '200 g bag',           150, 'shelf'),
  ('Crackers',             'Snacks',                     null,           '200 g box',           140, 'shelf'),
  ('Nuts',                 'Snacks',                     null,           '300 g bag',           170, 'shelf'),
  ('Trail Mix',            'Snacks',                     null,           '400 g bag',           150, 'shelf'),

  ('Juice',                'Beverages',                  'juice',        '1 L carton',          110, 'shelf'),
  ('Sparkling Water',      'Beverages',                  null,           '12 × 355 mL cans',    0,   'shelf'),
  ('Iced Tea',             'Beverages',                  null,           '2 L bottle',          90,  'shelf'),
  ('Shelf-Stable Milk',    'Beverages',                  null,           '1 L carton',          130, 'shelf'),
  ('Soda',                 'Beverages',                  null,           '12 × 355 mL cans',    150, 'shelf'),

  ('Frozen Vegetables',    'Frozen Foods',               null,           '750 g bag',           60,  'frozen'),
  ('Frozen Fruit',         'Frozen Foods',               null,           '600 g bag',           70,  'frozen'),
  ('Frozen Waffles',       'Frozen Foods',               null,           '8-pack',              180, 'frozen'),
  ('Ice Cream',            'Frozen Foods',               'ice-cream',    '1.5 L tub',           140, 'frozen')
) as t(name, category, photo, package_size, calories, storage)
join public.food_category c on c.name = t.category;
