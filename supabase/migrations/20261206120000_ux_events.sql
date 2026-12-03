-- User-test tracking (#doc/draft-2-1202/user-test-tracking.md). A facilitator starts a test session from Profile
-- (test builds only, EXPO_PUBLIC_STUDY_MODE=1); the phone records named donation-flow events locally and uploads them
-- when the session ends. Sessions are labelled per phone (A-01, A-02, B-01…), since 4–5 phones are shared by every
-- tester. No typed text or photos: only event names, steps, ids and counts. Truncate both tables after the study.

-- 1. One row per event. The id is made on the phone, so a retried upload can't duplicate a row.
create table public.ux_events (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  session_id uuid not null,
  session_label text not null,
  attempt_id uuid, -- one donate attempt (tap a food type → Share donation or leave); null outside one
  name text not null,
  props jsonb not null default '{}'::jsonb,
  client_at timestamptz not null, -- when it happened on the phone
  created_at timestamptz not null default now()
);
create index ux_events_attempt_idx on public.ux_events (attempt_id, client_at);
create index ux_events_session_idx on public.ux_events (session_id, client_at);

-- 2. One row per session, uploaded when it ends
create table public.ux_sessions (
  id uuid primary key,
  label text not null,
  device text not null,
  user_id uuid not null default auth.uid(),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  event_count int not null,
  created_at timestamptz not null default now()
);

-- The app may only add rows as itself; reading and exporting is for the dashboard
alter table public.ux_events enable row level security;
alter table public.ux_sessions enable row level security;
create policy "Users add own events" on public.ux_events
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users add own sessions" on public.ux_sessions
  for insert to authenticated with check (user_id = (select auth.uid()));
grant insert on public.ux_events, public.ux_sessions to authenticated;

-- 3. One row per donate attempt, for CSV export (Dashboard → Table Editor → ux_donation_attempts → Export).
-- Step times run from entering a step to the next step change, submit or abandon; review is step 4. active_s
-- leaves out time with the app in the background.
create view public.ux_donation_attempts with (security_invoker = true) as
with ev as (
  select * from public.ux_events where attempt_id is not null
),
marks as (
  select
    attempt_id,
    name,
    (props->>'step')::int as step,
    client_at,
    lead(client_at) over (partition by attempt_id order by client_at, created_at) as next_at
  from ev
  where name in ('donate_start', 'step_enter', 'donate_submit', 'donate_abandon')
),
steps as (
  select
    attempt_id,
    sum(extract(epoch from next_at - client_at)) filter (where step = 1) as photo_s,
    sum(extract(epoch from next_at - client_at)) filter (where step = 2) as labels_s,
    sum(extract(epoch from next_at - client_at)) filter (where step = 3) as details_s,
    sum(extract(epoch from next_at - client_at)) filter (where step = 4) as review_s
  from marks
  where name = 'step_enter' and next_at is not null
  group by attempt_id
),
switches as (
  select
    attempt_id,
    name,
    client_at,
    lead(name) over (partition by attempt_id order by client_at, created_at) as next_name,
    lead(client_at) over (partition by attempt_id order by client_at, created_at) as next_at
  from ev
  where name in ('app_background', 'app_foreground')
),
away as (
  select attempt_id, sum(extract(epoch from next_at - client_at)) as away_s
  from switches
  where name = 'app_background' and next_name = 'app_foreground'
  group by attempt_id
),
attempts as (
  select
    attempt_id,
    min(session_label) as session_label,
    (array_agg(session_id))[1] as session_id,
    min(props->>'foodTypeId') filter (where name = 'donate_start') as food_type_id,
    min(props->>'source') filter (where name = 'donate_start') as source,
    min(client_at) as started_at,
    min(client_at) filter (where name = 'donate_submit') as submitted_at,
    min(client_at) filter (where name = 'donate_abandon') as abandoned_at,
    max(client_at) as last_at,
    max((props->>'items')::int) filter (where name = 'donate_submit') as items,
    count(*) filter (where name = 'photo_taken' and (props->>'retake')::boolean) as retakes,
    count(*) filter (where name = 'validation_error') as validation_errors,
    count(*) filter (where name = 'review_edit') as review_edits,
    count(*) filter (where name = 'tap') as taps
  from ev
  group by attempt_id
)
select
  a.session_label,
  a.session_id,
  a.attempt_id,
  ft.name as food_type,
  a.source,
  a.started_at,
  a.submitted_at,
  a.submitted_at is not null as completed,
  round(extract(epoch from coalesce(a.submitted_at, a.abandoned_at, a.last_at) - a.started_at)::numeric, 1) as total_s,
  round((extract(epoch from coalesce(a.submitted_at, a.abandoned_at, a.last_at) - a.started_at)
    - coalesce(w.away_s, 0))::numeric, 1) as active_s,
  round(s.photo_s::numeric, 1) as photo_s,
  round(s.labels_s::numeric, 1) as labels_s,
  round(s.details_s::numeric, 1) as details_s,
  round(s.review_s::numeric, 1) as review_s,
  a.items,
  a.retakes,
  a.validation_errors,
  a.review_edits,
  a.taps
from attempts a
left join steps s using (attempt_id)
left join away w using (attempt_id)
left join public.food_type ft on ft.id::text = a.food_type_id
order by a.started_at;

revoke all on public.ux_donation_attempts from anon, authenticated;
