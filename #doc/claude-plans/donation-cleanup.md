# Donation cleanup: delete photos of expired and 2-month-old donations, keep a slim record

## Context
The PM asked to delete donations that are more than 2 months old, assuming they've been taken, and to delete expired donations. The DB design spec (§2 donation_photos, §5) already planned a scheduled job that deletes the **photos** of expired donations and **keeps the donation row**, so that My Donations stays complete.

Decided with the developer:
- When a donation **expires** (`expires_on` before campus today) **or** was **donated more than 2 months ago** (`donated_at < now() − interval '2 months'`), its photos are deleted (Storage files and `donation_photos` rows) and it's hidden from the feed.
- **The donation row stays**, with `nutrition_facts` and `donation_allergens`, so My Donations and impact numbers survive.
- Expired submissions were already blocked by the client validation and by `submit_donation` step 2, so nothing was needed there.
- **Spec follow-up:** the DB design PDF should add the 2-month rule to §2 (donation_photos) and §5.

## How it works
- **Migration** [20261129120000_donation_cleanup.sql](../../supabase/migrations/20261129120000_donation_cleanup.sql) is non-destructive:
  - enables `pg_cron`
  - adds `purgeable_donation_photos(p_limit)`, which returns the photo paths of unlisted donations; only `service_role` can run it
  - grants `select, delete` on `donation_photos` to `service_role`
  - adds `run_donation_cleanup()`, which calls the Edge Function through `pg_net` with a secret from Vault, and does nothing until the secrets exist
  - schedules `donation-cleanup` daily at 08:15 UTC, which is 00:15 PST or 01:15 PDT.
- **Edge Function** [cleanup-donations](../../supabase/functions/cleanup-donations/index.ts) runs in batches of 500, capped at 20 batches per run. It calls the RPC, then removes the Storage files through the Storage API, then deletes the rows. Files go first, so if it fails halfway the next run retries. A request without the `x-webhook-secret` header gets a 403. `verify_jwt = false` is set in `supabase/config.toml`.
- **App:**
  - The feed also filters on `donated_at >= now − FEED_MAX_AGE_MONTHS`, so items disappear right away rather than at the next nightly run.
  - The donation page shows "This item is no longer listed in the fridge…" for unlisted items, and hides the empty Food photos field once the photos are gone.

## One-off setup
`project_url` is already in Vault from the push notifications setup.
1. `npx supabase db push`
2. `npx supabase functions deploy cleanup-donations`
3. `npx supabase secrets set CLEANUP_WEBHOOK_SECRET=<random>`
4. In the SQL editor: `select vault.create_secret('<same random>', 'cleanup_webhook_secret');`

## Verification
1. `select * from cron.job` lists `donation-cleanup`. An app user calling `purgeable_donation_photos` with RPC gets a permission error.
2. Create test donations in the app. In the SQL editor, set one's `expires_on` to yesterday and another's `donated_at` to 3 months ago.
3. Run `select public.run_donation_cleanup();`, then check:
   - Both test donations have lost their `donation_photos` rows and Storage files.
   - Their `donations` and `nutrition_facts` rows remain.
   - A current donation is untouched.
   - Running it again deletes nothing.
4. Neither test item shows in the feed. Opening one by URL shows the notice and no broken images.
5. The next day, `select * from cron.job_run_details order by start_time desc limit 5;` shows a successful run, and the Edge Function logs show the count.
