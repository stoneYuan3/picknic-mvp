-- Mock data for the LOCAL development database only. `npx supabase start` (first run) and `npx supabase db reset`
-- load it after the migrations; `supabase db push` never runs it, so it can't reach the hosted project.
--
-- The migrations already create the categories, the 46 official food types (the 6 with a photo are visible), the
-- student unions and the storage buckets. This adds three demo students and some of today's votes, so the Vote and
-- Donation tabs show vote counts. The food type photos are files, not rows: `npm run db:photos` uploads them.
-- Demo students can't sign in (no password, and sign-up makes its own account); they only exist as voters.

-- 1. Demo students. The handle_new_user trigger creates their profiles from the metadata. GoTrue expects the token
-- columns to be empty strings, not null.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', d.id, 'authenticated', 'authenticated', d.email, '', now(),
  '{"provider": "email", "providers": ["email"]}'::jsonb,
  jsonb_build_object('first_name', d.first_name, 'last_name', d.last_name, 'student_union_id', d.union_id),
  now(), now(), '', '', '', ''
from (values
  ('11111111-1111-4111-8111-111111111111'::uuid, 'demo1@ubc.ca', 'Avery', 'Demo', 'ubc-ams'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'demo2@sfu.ca', 'Jordan', 'Demo', 'sfss'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'demo3@thecdm.ca', 'Sam', 'Demo', 'cdm')
) as d (id, email, first_name, last_name, union_id)
on conflict (id) do nothing;

-- 2. Today's votes (campus day, America/Vancouver): 3 each, all different types, so Yogurt leads with 3, Eggs has 2
-- and the rest 1. Picked by photo, since only the photographed types are visible.
insert into public.votes (user_id, food_type_id, voted_on)
select v.user_id, ft.id, (now() at time zone 'America/Vancouver')::date
from (values
  ('11111111-1111-4111-8111-111111111111'::uuid, 'yogurt'),
  ('11111111-1111-4111-8111-111111111111'::uuid, 'eggs'),
  ('11111111-1111-4111-8111-111111111111'::uuid, 'oat-milk'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'yogurt'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'eggs'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'juice'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'yogurt'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'sliced-bread'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'ice-cream')
) as v (user_id, photo)
join public.food_type ft on ft.photo_path = 'official/v2/' || v.photo || '.jpg'
on conflict do nothing;
