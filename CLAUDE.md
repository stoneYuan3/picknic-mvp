# PickNic

@AGENTS.md

Community food-sharing app for a university campus fridge in Vancouver, Canada. Students vote daily for the food they want stocked, and donors donate packaged food in response. The audience is students, many with financial difficulty. It's an unfunded volunteer project.

Requirements live in `#doc/` (App Context, Donation DB design, Donation Form Frontend Spec). Read the relevant document before building a feature, and don't invent behaviour the specs don't define.

## Tech stack
- **Frontend:** Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6 (strict), Expo Router (typed routes), React Compiler, Reanimated 4
- **Backend:** Supabase (Postgres, Auth, Storage), free tier. Database work goes in `supabase/`.
- **Nutrition data:** Open Food Facts (ODbL licence, must be credited)
- **Ship target (MVP):** installable PWA hosted on Vercel
- **Post-MVP:** once funding is in place, launch on the Google Play Store and Apple App Store, and upgrade to Supabase Pro. Keep the code cross-platform (iOS, Android, web) so the PWA can become native builds without a rewrite.
- **Package manager:** npm

## Constraints
- **$0 budget:** stay within the Supabase and Vercel free tiers, and use no paid APIs or services
- **Offline-first:** the fridge has no stable internet, so donating must work fully offline and sync later
- **PWA limits:** must work in mobile browsers, including iOS Safari (e.g. no Background Sync)
- **Campus timezone:** "today" means `America/Vancouver`
- **Canadian context:** Canadian nutrition labels and Health Canada allergen and daily-value standards
- **Packaged food only:** every donation has an expiry date
- **Auth:** sign-up requires an academic email
- **Table grants:** new tables are not exposed to the API by default. Every migration that creates a table must `grant` the needed privileges to `authenticated` alongside its RLS policies.

## Current phase
- Phase 1 is the donation system. The team is reviewing donation-flow variations, one git branch each; the database supports all of them (migrations must stay non-destructive and land on `master` first):
  - `master` / `allergen` / `v2`: offline Open Food Facts copy (`scripts/off/`) auto-fills nutrition facts; v2 also pre-selects allergens
  - `v3` (this branch): the food type is picked on the Donation tab (Student Picks by votes, or search), then a 3-step donate flow (item photo → Nutrition Facts + ingredients photos on one screen → title, best-before date and "Is the item sealed?", where No blocks), with "Share Another Item" (another package of the same food type, back to the photo step; a different type is picked via "Donate more" on the success page) and one review page per sitting (4th progress dash: one card per item with Category/Title/Best before/Package rows, photo gallery, and a safety checkbox before "Share donation"), then the "Donation Submitted" page (`src/app/donation/success.tsx`: map placeholder, Home / Donate more); each item is still its own draft and donation. All three photos are required and camera-only. Plan: `#doc/claude-plans/donation-steps.md`
  - The barcode was dropped from the flow, so new donations show no "PickNic Summary" (Open Food Facts by barcode); older donations with a barcode still do. `barcode-scanner.tsx` and the ZXing setup are now unused and can be removed with the build script's ZXing copy step. Original v3 plan: `#doc/claude-plans/variation-3-barcode-summary.md`
- Built on v3: auth, the Home / Vote / Donation / Profile tabs, the donate form with offline drafts and upload queue, the Fridge feed and donation page, and the PWA offline shell (`npm run build:web`). Only donating must work offline; the PickNic Summary needs internet.
- UI overhaul (assets `#doc/assets/new-ui/`, mockups and notes `#doc/assets/new-ui-examples/`), in three steps: (1) onboarding, Home and shared UI (done), (2) the Vote page and voting (done), (3) the donation flow (done; plan: `#doc/claude-plans/ui-overhaul-step-3-donation.md`). Signed-in users land on Home; signed-out users on `/welcome`. Poppins font, light-only palette in `src/constants/theme.ts` (`dark` reuses it until one is designed; teal text uses `primaryText`, not `primary`, for contrast). The Fridge Feed is `/feed`, opened from Home's "View All" (not a tab). Shared brand pieces live in `src/components/brand/`. Plan: `#doc/claude-plans/ui-overhaul-step-1.md`
- Guided capture (web only) for nutrition-label and ingredient photos: live light/glare/blur/steadiness checks; the shutter unlocks only while all checks pass (no override), no libraries. Native still uses the system camera. Plan: `#doc/claude-plans/photo-capture-guidance.md`
- Label check (web only): an on-device Teachable Machine model (`public/models/label-check/`, TensorFlow.js loaded lazily, precached for offline) also locks the guided camera's shutter when the frame isn't a label, and discards such a photo from the phone-camera fallback; a swapped label is only a hint. Fails open if the model can't run. Retrain by replacing the three model files; tune `LABEL_THRESHOLDS` in `src/lib/label-check.ts`. Plan: `#doc/claude-plans/label-check.md`
- Donation cleanup: a nightly pg_cron job (08:15 UTC) calls the Edge Function `supabase/functions/cleanup-donations`, which deletes the photos (Storage files, then `donation_photos` rows) of donations that expired or were donated more than 2 months ago; the donation row stays as a slim record for My Donations. The feed hides both (`FEED_MAX_AGE_MONTHS` in `src/lib/donations/feed.ts`, kept in sync with `purgeable_donation_photos`). One-off setup (function secret, Vault entry): `#doc/claude-plans/donation-cleanup.md`
- Next: My Donations.
- Custom food types ("Request"): the floating mascot on the Vote and Donation tabs says "Don't see an item listed?" with a Request button, opening `/food-type/new` (`src/app/food-type/new.tsx`): one photo (camera or gallery) → name, category, dietary and donation standard (prefilled with the default) → "Food Type Added" with Home / Add More. Needs internet; the type is live for everyone at once (no moderation yet). Photos go to the public `food-type-photos` bucket at `custom/<user id>/<id>.jpg`. Rules and `createFoodType`: `src/lib/food-types.ts`. Migration `20261201120000_custom_food_types.sql` (upload policies, name/standard length checks, case-insensitive unique name) must land on `master` first. Plan: `#doc/claude-plans/custom-food-types.md`
- Account: Profile shows nickname, email and password with Change pages (`src/app/account/`); the password change re-checks the current password first (shared phones). Forgotten password is by emailed 6-digit code on `/forgot-password` (code + new password in one step, since verifying signs the user in). One-off setup: Supabase **Authentication → Email Templates → Reset Password** must include `{{ .Token }}`, like Confirm signup. Migration `20261130120000_nickname_length.sql` (1–30 characters, `not valid`, must land on `master` first). Shared rules: `src/lib/account-rules.ts`.
- Donation push notifications (Web Push, built on v3): every opted-in user except the donor gets "An Item is Donated" when a donation reaches the server. Asked once on the Vote tab after first sign-in; Profile has a switch. Trigger + `pg_net` → Edge Function `supabase/functions/notify-donation` (Deno; excluded from tsc/eslint). Native push is post-MVP. The migration `20261126120000_push_notifications.sql` was made on v3 and must be cherry-picked to `master`. Plan and one-off setup (VAPID keys, function secrets, Vault entries, `EXPO_PUBLIC_VAPID_PUBLIC_KEY`): `#doc/claude-plans/donation-notifications.md`
- Voting (migration `20261129180000_voting.sql`, must land on `master` before other branches use it): one vote per campus day via the `cast_vote` RPC; the daily limit and today's pick live on `profiles` (`last_voted_on`, `last_voted_food_type_id`), each vote is a row in `votes`. A donation deletes its food type's vote rows (trigger `donations_clear_votes`); when "your pick was donated" notifications are built they must run before that delete. Vote counts aren't shown on the Vote page; `food_type_vote_counts()` is for the donation page (step 3). Voting needs internet. Plan: `#doc/claude-plans/ui-overhaul-step-2-voting.md`
- The web build is a static single-page app (`web.output: "single"`). The service worker only runs in production builds, so test offline behaviour with `npm run build:web` + `npx serve dist`.

## AI usage log
When the user's whole message is `LOG`, run `npm run log:ai`. It exports every Claude Code conversation for this project from `~/.claude/projects/` into `#doc/logs/` (one Markdown file per session plus `README.md`), with Claude's reasoning and raw tool output left out and secrets redacted. Then report the files written. Don't write or edit the logs by hand. It only covers sessions run on this machine.

## Dev Report
After each phrase, briefly report the developer on what you have done and list the files you added, changed, moved or deleted in the file system. Each file changelog should come with a conscise one sentence description on the rationale. Make sure the file title is a link that can let me open it in vs code. if makes sense, also indicate which lines are added, changed or removed.