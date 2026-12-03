-- 1. User-test uploads through an RPC (#doc/draft-2-1202/user-test-tracking.md). Direct upserts into ux_events kept
-- getting 403: after the select (id) grant (20261207090000) the privilege error was gone, but the upsert's
-- ON CONFLICT … RETURNING then made Postgres apply SELECT policies to the new row, and these tables deliberately
-- have none. This function inserts as its owner (no grant or RLS checks), stamps user_id itself, and keeps the
-- dedupe: ids are made on the phone, so a retried batch is ignored. Same pattern as submit_donation / cast_vote.
-- The direct insert grants and policies stay; the app no longer uses them.
create or replace function public.upload_ux(p_events jsonb default '[]'::jsonb, p_sessions jsonb default '[]'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception using message = 'Please sign in again.', errcode = '42501';
  end if;

  insert into public.ux_events (id, user_id, session_id, session_label, attempt_id, name, props, client_at)
  select e.id, v_uid, e.session_id, e.session_label, e.attempt_id, e.name, coalesce(e.props, '{}'::jsonb), e.client_at
  from jsonb_to_recordset(coalesce(p_events, '[]'::jsonb)) as e(
    id uuid, session_id uuid, session_label text, attempt_id uuid, name text, props jsonb, client_at timestamptz
  )
  on conflict (id) do nothing;

  insert into public.ux_sessions (id, label, device, user_id, started_at, ended_at, event_count)
  select s.id, s.label, s.device, v_uid, s.started_at, s.ended_at, s.event_count
  from jsonb_to_recordset(coalesce(p_sessions, '[]'::jsonb)) as s(
    id uuid, label text, device text, started_at timestamptz, ended_at timestamptz, event_count int
  )
  on conflict (id) do nothing;
end;
$$;

revoke execute on function public.upload_ux(jsonb, jsonb) from public, anon;
grant execute on function public.upload_ux(jsonb, jsonb) to authenticated;

-- 2. For now, only official food types with a real photo are shown (6 of 46). Data only: the app already leaves out
-- hidden types, empty category chips and votes for hidden types. To bring one back, upload its photo to
-- food-type-photos/official/v2/ and run:
--   update public.food_type set photo_path = 'official/v2/<slug>.jpg', hidden = false where name = '<Name>';
-- Custom types always have a photo and aren't touched.
update public.food_type set hidden = (photo_path is null) where created_by is null;
