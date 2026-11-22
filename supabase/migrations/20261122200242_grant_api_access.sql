-- This project does not auto-grant new tables to the API roles; grant explicitly per table.
-- RLS policies (already in place) still decide which rows each user can see or change.

-- profiles: users read their own row (RLS); update(nickname) was already granted
grant select on public.profiles to authenticated;

-- food_category: read-only reference data
grant select on public.food_category to authenticated;

-- food_type: read all; create and delete own custom types (RLS); update(name, category_id, photo_path) already granted
grant select, insert, delete on public.food_type to authenticated;
