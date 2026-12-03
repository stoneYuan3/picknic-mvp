-- Fix for user-test uploads (20261206120000_ux_events.sql). flushStudy() in src/lib/study.ts uploads with
-- upsert(..., { onConflict: 'id', ignoreDuplicates: true }), i.e. INSERT … ON CONFLICT (id) DO NOTHING, and Postgres
-- needs SELECT on the conflict column for that. With only INSERT granted, every upload got 403 / 42501 and the
-- events stayed "waiting to upload" on the phone.
-- Column-level and harmless: neither table has a SELECT policy, so RLS still returns no rows to the app.
grant select (id) on public.ux_events, public.ux_sessions to authenticated;
