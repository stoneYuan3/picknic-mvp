# PicNic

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
- Phase 1 is the donation system. Built so far: auth, the Vote / Donate / Fridge feed / Profile tabs, the donate form with offline drafts and upload queue, the offline Open Food Facts barcode lookup (`scripts/off/`; a scan also pre-selects OFF's "contains" allergens, an addition to the form spec), and the PWA offline shell (`npm run build:web`).
- Next: the expired-photo cleanup job, then the Fridge feed and My Donations reading real donations.
- The voting board and notifications come later; the voting design isn't settled yet.
- The web build is a static single-page app (`web.output: "single"`). The service worker only runs in production builds, so test offline behaviour with `npm run build:web` + `npx serve dist`.

## Dev Report
After each phrase, briefly report the developer on what you have done and list the files you added, changed, moved or deleted in the file system. Each file changelog should come with a conscise one sentence description on the rationale. Make sure the file title is a link that can let me open it in vs code. if makes sense, also indicate which lines are added, changed or removed.