-- 1. Public bucket for food type photos (official icons now, custom type photos later).
-- Public = anyone can read; there are no upload policies yet, so only admins can add files.
insert into storage.buckets (id, name, public, allowed_mime_types)
values ('food-type-photos', 'food-type-photos', true,
        array['image/svg+xml', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- 2. Categories for the MVP (DB design §4)
insert into public.food_category (name, require_nutritions) values
  ('Raw Meat & Poultry', false),
  ('Fish & Seafood',     false),
  ('Dairy',              true),
  ('Snacks',             true),
  ('Drinks & Beverages', true),
  ('Instant Meals',      true);

-- 3. Official food types (created_by NULL). Icons live in the bucket at official/<slug>.svg;
-- source files are in #doc/assets/food-types. To swap a photo later, upload a new filename and update photo_path.
insert into public.food_type (name, category_id, photo_path)
select t.name, c.id, 'official/' || t.slug || '.svg'
from (values
  ('Raw Meat & Poultry', 'Ground Pork',       'ground-pork'),
  ('Raw Meat & Poultry', 'Pork Rib',          'pork-rib'),
  ('Raw Meat & Poultry', 'Ground Beef',       'ground-beef'),
  ('Raw Meat & Poultry', 'Beef Steak',        'beef-steak'),
  ('Raw Meat & Poultry', 'Chicken Thighs',    'chicken-thighs'),
  ('Raw Meat & Poultry', 'Chicken Breast',    'chicken-breast'),
  ('Raw Meat & Poultry', 'Egg',               'egg'),
  ('Fish & Seafood',     'Salmon',            'salmon'),
  ('Fish & Seafood',     'Basa Fish',         'basa-fish'),
  ('Fish & Seafood',     'Shrimp',            'shrimp'),
  ('Dairy',              'Milk',              'milk'),
  ('Dairy',              'Yogurt',            'yogurt'),
  ('Dairy',              'Cheese',            'cheese'),
  ('Dairy',              'Butter',            'butter'),
  ('Snacks',             'Dried Fruits',      'dried-fruits'),
  ('Snacks',             'Mixed Nuts',        'mixed-nuts'),
  ('Snacks',             'Protein Bars',      'protein-bars'),
  ('Drinks & Beverages', 'Oat Milk',          'oat-milk'),
  ('Drinks & Beverages', 'Coconut Milk',      'coconut-milk'),
  ('Drinks & Beverages', 'Orange Juice',      'orange-juice'),
  ('Instant Meals',      'Instant Noodle',    'instant-noodle'),
  ('Instant Meals',      'Instant Rice Bowl', 'instant-rice-bowl')
) as t(category, name, slug)
join public.food_category c on c.name = t.category;
