-- Donation push notifications: every opted-in user except the donor gets "An Item is Donated" when a donation
-- reaches the server. Non-destructive: one new table, three functions and a trigger; nothing existing changes.
-- Built on v3; cherry-pick to master before the other variation branches use it (see CLAUDE.md).
--
-- One-off setup outside this migration (secrets never go in git):
--   select vault.create_secret('<project url>', 'project_url');
--   select vault.create_secret('<random string>', 'push_webhook_secret');  -- same value as the function secret
-- Until both exist the trigger does nothing, so local and dev databases work without push.

create extension if not exists pg_net with schema extensions;

-- 1. One row per device that allowed notifications. platform 'expo' is reserved for native builds (post-MVP),
-- where endpoint holds the Expo push token and the key columns stay null.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null default 'web' check (platform in ('web', 'expo')),
  endpoint text not null unique,
  p256dh text,
  auth text,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "Users read own push subscriptions" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users delete own push subscriptions" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

-- this project doesn't auto-grant tables to the API roles (see CLAUDE.md); writes go through save_push_subscription.
-- service_role is what the notify-donation Edge Function uses to list and prune subscriptions.
grant select, delete on public.push_subscriptions to authenticated;
grant select, delete on public.push_subscriptions to service_role;

-- 2. Save this device's subscription for the caller. Upserts on endpoint, so a phone last used by another
-- account moves to the caller instead of failing.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_endpoint is null or p_endpoint !~ '^https://' or char_length(p_endpoint) > 2048 then
    raise exception 'Invalid push endpoint' using errcode = '22023';
  end if;

  insert into public.push_subscriptions (user_id, platform, endpoint, p256dh, auth)
  values (v_uid, 'web', p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- 3. Remove this device's subscription (Profile switch off, sign-out). Only the caller's own row.
create or replace function public.delete_push_subscription(p_endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

revoke execute on function public.delete_push_subscription(text) from public, anon;
grant execute on function public.delete_push_subscription(text) to authenticated;

-- 4. After a donation is inserted, ask the notify-donation Edge Function to send the push. pg_net queues the
-- request and sends it after commit, so submit_donation is never slowed down or failed by push delivery,
-- and a rolled-back donation sends nothing.
create or replace function public.notify_new_donation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_webhook_secret';
  if v_url is null or v_secret is null then
    return new;
  end if;

  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/notify-donation',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    body := jsonb_build_object('donation_id', new.id, 'donor_id', new.donor_id)
  );
  return new;
end;
$$;

revoke execute on function public.notify_new_donation() from public, anon, authenticated;

create trigger donations_notify_new
  after insert on public.donations
  for each row execute function public.notify_new_donation();
