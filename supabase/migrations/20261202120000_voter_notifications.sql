-- "Your pick was donated" notifications (App Context "Voting System"). Voters of the donated food type get a
-- targeted push; everyone else (except the donor) still gets "An Item is Donated".
--
-- Why the voters are collected here: both AFTER INSERT triggers on donations fire in name order, so
-- donations_clear_votes runs before donations_notify_new and the votes are gone by then. clear_votes_on_donation
-- now reads the voters in the same statement that deletes their votes and sends the one notify-donation request
-- (pg_net queues it and sends it after commit, so a rolled-back donation sends nothing).
--
-- Non-destructive: two functions replaced in place; no trigger, table or column is dropped. Must land on master
-- first (see CLAUDE.md). Uses the same Vault entries as 20261126120000_push_notifications.sql; until they exist
-- the votes are still cleared but nothing is sent.

-- 1. Clear the donated type's votes, then ask notify-donation to tell its voters and everyone else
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
    with deleted as (
      delete from public.votes where food_type_id = new.food_type_id returning user_id
    )
    select coalesce(array_agg(distinct user_id), '{}') into v_voters from deleted;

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

-- 2. The request above replaces this trigger's; kept as a no-op so nothing is dropped (a later migration may
-- remove the donations_notify_new trigger)
create or replace function public.notify_new_donation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  return new; -- notify-donation is now called by clear_votes_on_donation, with the voters
end;
$$;

revoke execute on function public.notify_new_donation() from public, anon, authenticated;
