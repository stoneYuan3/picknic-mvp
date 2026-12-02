-- Three votes per campus day, each for a different food type, counted from the votes table.
-- A donation now marks its food type's votes as cleared (cleared_at) instead of deleting them, so a day's votes can
-- always be counted: a vote whose item was donated stays spent. profiles.last_voted_on / last_voted_food_type_id are
-- no longer written or read (kept, so the migration stays non-destructive and other branches still work).
-- Must land on master first, like the other shared migrations. Plan: #doc/claude-plans/three-votes-per-day.md

-- 1. Cleared votes stay as history; only uncleared ones count towards a food type's total
alter table public.votes add column if not exists cleared_at timestamptz;

create index if not exists votes_user_day_idx on public.votes (user_id, voted_on);
-- Earlier data may hold the same vote twice (same user, food type and day): keep the earliest, drop the copies,
-- so the unique index below can be created. Copies only inflated that type's count; nobody loses a distinct pick.
delete from public.votes v
using public.votes earlier
where v.user_id = earlier.user_id
  and v.food_type_id = earlier.food_type_id
  and v.voted_on = earlier.voted_on
  and (earlier.created_at, earlier.id) < (v.created_at, v.id);

-- One vote per food type per user per day
create unique index if not exists votes_one_per_type_per_day on public.votes (user_id, food_type_id, voted_on);

-- 2. Cast one of today's votes. Errors the app branches on carry a hint
-- ('no_votes_left', 'already_voted_for_type', 'food_type_missing').
create or replace function public.cast_vote(p_food_type_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_daily_votes constant int := 3; -- keep in step with DAILY_VOTES in src/lib/votes.ts
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'America/Vancouver')::date;
  v_used int;
begin
  if v_uid is null then
    raise exception 'Sign in to vote.';
  end if;

  -- Lock the profile row so two quick taps can't both get under the daily limit
  perform 1 from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'Profile not found.';
  end if;

  -- Cleared votes still count: a donated pick doesn't give the vote back
  select count(*) into v_used from public.votes where user_id = v_uid and voted_on = v_today;
  if v_used >= v_daily_votes then
    raise exception using message = 'You''ve used all your votes today.', hint = 'no_votes_left';
  end if;

  if exists (
    select 1 from public.votes where user_id = v_uid and voted_on = v_today and food_type_id = p_food_type_id
  ) then
    raise exception using message = 'You''ve already voted for this today.', hint = 'already_voted_for_type';
  end if;

  if not exists (select 1 from public.food_type where id = p_food_type_id and not hidden) then
    raise exception using message = 'This food type was removed – please choose another.', hint = 'food_type_missing';
  end if;

  insert into public.votes (user_id, food_type_id, voted_on) values (v_uid, p_food_type_id, v_today);
end;
$$;

revoke execute on function public.cast_vote(uuid) from public, anon;
grant execute on function public.cast_vote(uuid) to authenticated;

-- 3. Current vote count per food type: votes not yet cleared by a donation
create or replace function public.food_type_vote_counts()
returns table (food_type_id uuid, votes integer)
language sql
stable
security definer
set search_path = ''
as $$
  select v.food_type_id, count(*)::integer from public.votes v where v.cleared_at is null group by v.food_type_id;
$$;

revoke execute on function public.food_type_vote_counts() from public, anon;
grant execute on function public.food_type_vote_counts() to authenticated;

-- 4. A donation clears its food type's votes (marks them instead of deleting), then asks notify-donation to tell
-- those voters and everyone else. Same as 20261202120000_voter_notifications.sql apart from the update.
create or replace function public.clear_votes_on_donation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_voters uuid[] := '{}';
  v_food_type_name text;
  v_url text;
  v_secret text;
begin
  if new.food_type_id is not null then
    with cleared as (
      update public.votes set cleared_at = now()
      where food_type_id = new.food_type_id and cleared_at is null
      returning user_id
    )
    select coalesce(array_agg(distinct user_id), '{}') into v_voters from cleared;

    select name into v_food_type_name from public.food_type where id = new.food_type_id;
  end if;

  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_webhook_secret';
  if v_url is null or v_secret is null then
    return new;
  end if;

  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/notify-donation',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    body := jsonb_build_object(
      'donation_id', new.id,
      'donor_id', new.donor_id,
      'food_type_name', v_food_type_name,
      'voter_ids', to_jsonb(v_voters)
    )
  );
  return new;
end;
$$;

revoke execute on function public.clear_votes_on_donation() from public, anon, authenticated;
