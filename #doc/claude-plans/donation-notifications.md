# Donation push notifications ("An Item is Donated")

## Context
The user wants every other user to get a push notification whenever someone donates. CLAUDE.md lists notifications as "later", but this request moves them forward. The scope is **donation alerts only**; vote-related notifications stay unplanned.

Decisions from the user:
- **Branch:** build on `v3`. This knowingly breaks the "migrations land on master first" rule, so the migration must be cherry-picked to master before the variation branches use it.
- **Who gets alerts:** users are expected to install the PWA to the Home Screen. Anyone who doesn't install may simply not get alerts.
- **Opt-in:** each user taps "Allow" once per phone, on both Android and iOS; no app can do that for them.
  - The app asks on the **home (Vote) tab the first time a user lands there after signing in**, once per user per device.
  - A **switch on Profile** lets them change their mind at any time.

Constraints: $0 budget (Supabase free tier, no paid push service), PWA first, and the code stays cross-platform so native builds can be added later.

## Technology
- **Web Push (VAPID):** free, no third-party service. Works in Chrome/Android in or out of the PWA, and in iOS Safari 16.4+ only for the installed PWA.
- **Sending:** a Postgres trigger on `donations` insert calls a **Supabase Edge Function** through `pg_net`.
  - The call is asynchronous, so `submit_donation` is never slowed down or made to fail by a push.
  - Free tier: one invocation per donation, far under the 500k/month limit.
  - The function sends with `npm:web-push@3.6.7`, the standard Web Push library. It runs inside the Edge Function, so it isn't added to the app's `package.json`.
- **Receiving:** a small `push` and `notificationclick` handler added to the generated service worker with Workbox `importScripts`.
  - `tag: 'new-donation'` makes several donations syncing at once (for example an offline queue flushing) collapse into one notification instead of a burst.
- **Offline donations:** the alert fires when the donation reaches the server, not when the donor taps Submit. That's correct, because the item isn't in the feed until then.
- **Native (post-MVP):** `push.ts` is a no-op stub. The table has a `platform` column (`web` | `expo`), so `expo-notifications` and Expo push tokens can be added later without a migration rewrite.

## Database: `supabase/migrations/<timestamp>_push_notifications.sql` (non-destructive)
- `create extension if not exists pg_net with schema extensions;`
- Table `public.push_subscriptions`:
  - `id uuid pk default gen_random_uuid()`
  - `user_id uuid not null references public.profiles(id) on delete cascade`
  - `platform text not null default 'web' check (platform in ('web','expo'))`
  - `endpoint text not null unique`
  - `p256dh text`, `auth text`
  - `created_at timestamptz default now()`
  - index on `user_id`
- RLS: users `select` and `delete` their own rows. Per CLAUDE.md, `grant select, delete … to authenticated`.
- RPC `save_push_subscription(p_endpoint, p_p256dh, p_auth)`:
  - `security definer`, `set search_path = ''`
  - Upserts on `endpoint` and sets `user_id = auth.uid()`. This handles a device whose endpoint was last saved under another account.
  - `grant execute … to authenticated`.
- RPC `delete_push_subscription(p_endpoint)`: deletes only the caller's own row; `grant execute`.
- Trigger function `notify_new_donation()`:
  - `security definer`.
  - Reads `project_url` and `push_webhook_secret` from **Vault**, so no secrets are committed.
  - Calls `net.http_post` to `<project_url>/functions/v1/notify-donation` with `{ donation_id, donor_id }` and an `x-webhook-secret` header.
  - If the Vault secrets are missing it does nothing, so local and dev setups without push still work.
  - Wired up with `after insert on public.donations for each row`.

## Edge Function: `supabase/functions/notify-donation/index.ts`
- Rejects the request unless `x-webhook-secret` matches the `PUSH_WEBHOOK_SECRET` env.
- Uses the service-role client (built-in env) to load `platform = 'web'` subscriptions where `user_id is distinct from donor_id`, so the donor isn't notified.
- Sends to all of them with `Promise.allSettled`. Payload: `{ title: 'An Item is Donated', body: 'Open PickNic to see what’s in the fridge.', url: '/feed' }`.
- Deletes subscriptions that return 404/410, which means the user uninstalled or revoked permission.
- VAPID keys and subject come from function secrets.
- [supabase/config.toml](supabase/config.toml): add `[functions.notify-donation] verify_jwt = false`, because the trigger authenticates with the secret header instead.

## Client
**New**
- `src/lib/push.web.ts`:
  - `pushSupport()` returns `'supported' | 'unsupported'`. It checks for `PushManager`, `Notification` and the service worker; on iOS these exist only when installed.
  - `isPushEnabled()`: permission is granted and a subscription exists.
  - `enablePush()` calls `Notification.requestPermission()` **first, inside the tap**, as iOS requires. It then runs `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: EXPO_PUBLIC_VAPID_PUBLIC_KEY })` and calls the `save_push_subscription` RPC.
  - `disablePush()`: RPC delete, then `subscription.unsubscribe()`.
  - `shouldAskForPush(userId)` / `markPushAsked(userId)` use localStorage key `picknic-push-asked:<userId>`, wrapped in try/catch.
- `src/lib/push.ts`: native stub (`unsupported`, no-ops).
- `src/components/notification-prompt.tsx`, a modal card shown on the Vote tab when all of these hold:
  - push is supported
  - `Notification.permission === 'default'`
  - `shouldAskForPush(userId)` is true

  Copy: "Get notified when food is donated", with buttons **Turn on** (calls `enablePush`) and **Not now**. Both mark the user as asked. It uses the styling of the existing [Button](src/components/ui/button.tsx).
- `src/components/notification-switch.tsx`: a "Donation alerts" row with an RN `Switch` that reflects `isPushEnabled()`.
  - It shows "Blocked in browser settings" when permission is `denied`.
  - It shows "Add PickNic to your Home Screen to get alerts" when unsupported on the web.
  - It renders nothing on native.
- `public/push-sw.js`:
  - `push` → `showNotification(title, { body, icon: '/icons/icon-192.png', tag: 'new-donation', renotify: true, data: { url } })`.
  - `notificationclick` → focus an open PickNic window and navigate it to `/feed`, or `clients.openWindow('/feed')`.

**Changed**
- [scripts/pwa/generate-sw.mjs](scripts/pwa/generate-sw.mjs): add `importScripts: ['push-sw.js']`. Expo export already copies `public/` into `dist/`.
- [src/app/(app)/index.tsx](src/app/(app)/index.tsx): render `<NotificationPrompt />`.
- [src/app/(app)/profile.tsx](src/app/(app)/profile.tsx):
  - Add `<NotificationSwitch />`.
  - "Sign out" first calls `disablePush()` with a short timeout and failures ignored, so the next account on a shared phone doesn't get the previous user's alerts.
- `.env` and Vercel env: add `EXPO_PUBLIC_VAPID_PUBLIC_KEY`. The public key is safe to ship.
- `CLAUDE.md`:
  - Note that donation notifications are built on v3.
  - Add the one-off setup steps.
  - Mark the migration as needing a cherry-pick to master.
- `#doc/claude-plans/donation-notifications.md`: this plan.

## One-off setup (the user runs these; I can't, because they need the project's keys)
1. Generate VAPID keys with `npx web-push generate-vapid-keys`.
2. Set the function secrets: `npx supabase secrets set VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:<team address> PUSH_WEBHOOK_SECRET=<random>`.
3. In the Supabase SQL editor, add the Vault secrets: `select vault.create_secret('<project url>', 'project_url'); select vault.create_secret('<same random>', 'push_webhook_secret');`
4. Deploy: `npx supabase db push` and `npx supabase functions deploy notify-donation`.
5. Add `EXPO_PUBLIC_VAPID_PUBLIC_KEY` to `.env` and to Vercel.

## Verification
1. `npx tsc --noEmit` and `npx expo lint`. `npm run build:web`, then confirm `dist/sw.js` contains `importScripts("push-sw.js")`.
2. After setup:
   - Two accounts on two phones, Android Chrome and an iPhone with the PWA installed.
   - Each sees the prompt once on the Vote tab after first sign-in. Taps "Turn on" and then "Allow", and a row appears in `push_subscriptions`.
3. Donate from phone A: phone B gets "An Item is Donated" and phone A gets nothing. Tapping the notification opens the Fridge feed.
4. Donate offline on A, then reconnect: B is notified when the queue syncs. Several queued donations collapse into one notification.
5. Turn the Profile switch off on B: the row is deleted and no more alerts arrive. Sign out on B: same.
6. Revoke permission on B in browser settings, then donate. The function's 410 response deletes the stale row; check it in the Edge Function logs.

## Voter notifications ("Your pick was donated", added later)
Migration `20261202120000_voter_notifications.sql`. Plan approved 2026-12-01.

- **Why the trigger changed:** both `AFTER INSERT` triggers on `donations` fire in name order, so `donations_clear_votes` runs before `donations_notify_new`, and the votes are gone by then.
- **What happens now:** `clear_votes_on_donation` deletes the food type's votes with `delete … returning user_id`, collects the distinct voters, reads the food type name, and makes the only `pg_net` call to `notify-donation`. The body is `{donation_id, donor_id, food_type_name, voter_ids}`. `notify_new_donation` is now a no-op; its trigger is kept so nothing is dropped.
- **notify-donation:** keeps its 500-per-page loop over `push_subscriptions`, with the donor excluded. Each device gets one message: **A** if its `user_id` is in `voter_ids` ("Your pick was donated!", "<food type> you voted for is in the fridge now.", opens `/donation/<id>`, tag `voted-donation`), otherwise **B** ("An Item is Donated", tag `new-donation`). It returns `{sent_voters, sent_others, removed}`. A request without `voter_ids` (the old trigger) sends B to everyone.
- **Service worker:** `public/push-sw.js` uses the payload's `tag`, so a later B doesn't replace an A.
- **Test:**
  1. User V votes for Milk and user O votes for something else.
  2. Donor D donates Milk.
  3. V gets A, which opens the donation page. O gets B. D gets nothing. Milk's count is back to 0.
