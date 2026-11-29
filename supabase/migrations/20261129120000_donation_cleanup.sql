-- Donation cleanup (Donation DB design §2 donation_photos and §5, plus the PM's 2-month rule): every night, delete
-- the photos (donation_photos rows and Storage files) of donations that have expired or were donated more than
-- 2 months ago. The donation row, its nutrition facts and allergens stay, so My Donations keeps a slim record.
-- Non-destructive: two functions, one grant and a cron job; nothing existing changes.
--
-- Storage files can only be deleted through the Storage API, so the job calls the cleanup-donations Edge Function,
-- which reads the paths from purgeable_donation_photos(), removes the files, then the rows.
--
-- One-off setup outside this migration (secrets never go in git):
--   select vault.create_secret('<random string>', 'cleanup_webhook_secret');  -- same value as the function secret
--   (project_url already exists from the push notifications setup)
-- Until both exist the job does nothing, so local and dev databases work without it.

create extension if not exists pg_cron;

-- 1. Photo paths to delete, oldest first. Keep the rule in sync with the feed filter (src/lib/donations/feed.ts).
create or replace function public.purgeable_donation_photos(p_limit integer default 500)
returns table (path text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.path
  from public.donation_photos p
  join public.donations d on d.id = p.donation_id
  where d.expires_on < (now() at time zone 'America/Vancouver')::date
     or d.donated_at < now() - interval '2 months'
  order by p.created_at
  limit greatest(1, least(p_limit, 1000));
$$;

revoke execute on function public.purgeable_donation_photos(integer) from public, anon, authenticated;
grant execute on function public.purgeable_donation_photos(integer) to service_role;

-- The Edge Function deletes the rows by path once their files are gone (select: the delete filters on path)
grant select, delete on public.donation_photos to service_role;

-- 2. Ask the cleanup-donations Edge Function to run. pg_net sends the request after this returns.
create or replace function public.run_donation_cleanup()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cleanup_webhook_secret';
  if v_url is null or v_secret is null then
    return;
  end if;

  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/cleanup-donations',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

revoke execute on function public.run_donation_cleanup() from public, anon, authenticated;

-- 3. Daily at 08:15 UTC: 00:15 PST / 01:15 PDT, so always just after midnight on campus.
-- cron.schedule replaces an existing job with the same name, so re-running this is safe.
select cron.schedule('donation-cleanup', '15 8 * * *', $$select public.run_donation_cleanup()$$);
