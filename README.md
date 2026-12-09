# Picknic

Picknic is a community food-sharing app for a campus fridge in Vancouver. Students vote each day for the food they want stocked, and donors leave packaged food in response.

It's an installable web app (PWA) built with [Expo](https://expo.dev) (React Native, Expo Router, TypeScript) on a [Supabase](https://supabase.com) backend (Postgres, Auth, Storage, Edge Functions), hosted on [Vercel](https://vercel.com).

## Run it locally

**You need:** Node 20 or later, npm, and access to the team's Supabase project. The Supabase CLI runs through `npx supabase`.

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` in the project root:

   ```bash
   # Required: Supabase → Project Settings → API Keys
   EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<your-key>

   # Optional
   EXPO_PUBLIC_VAPID_PUBLIC_KEY=<web-push-public-key>   # donation push notifications
   EXPO_PUBLIC_STUDY_MODE=1                             # user-test builds only: shows the "User test" card
   ```

   Anything starting with `EXPO_PUBLIC_` is built into the app, and anyone can read it in the browser. Only put public values here, never the service role key or other secrets.

3. Set up Supabase. You only need this for a new project, or after pulling new migrations or function changes:

   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push                  # apply the migrations in supabase/migrations
   npx supabase functions deploy         # student-sign-in, notify-donation, cleanup-donations
   ```

   Sign-up only needs the migrations and the `student-sign-in` function. Push notifications and the nightly photo cleanup stay switched off until you add their secrets:
   - function secrets with `npx supabase secrets set`: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_WEBHOOK_SECRET`, `CLEANUP_WEBHOOK_SECRET`
   - Vault entries in the SQL editor: `project_url`, `push_webhook_secret`, `cleanup_webhook_secret`

   The step-by-step guides are [passwordless sign-up](%23doc/claude-plans/passwordless-signup.md), [push notifications](%23doc/claude-plans/donation-notifications.md) and [donation cleanup](%23doc/claude-plans/donation-cleanup.md).

   In **Authentication → URL Configuration**, set the Site URL to your deployed URL and add `https://*.vercel.app/**` to the Redirect URLs.

4. Start the app:

   ```bash
   npm run web          # opens it in the browser (npx expo start for other targets)
   npx expo lint        # lint
   npx tsc --noEmit     # typecheck
   ```

   The service worker (offline mode and updates) only runs in production builds. To test offline behaviour:

   ```bash
   npm run build:web
   npx serve dist
   ```

   The camera needs HTTPS or `localhost`. A phone opening your computer's local IP over plain HTTP can't take photos, so test on a phone with a Vercel preview URL.

## Deploy

Vercel builds and hosts the app. `vercel.json` already sets the build command (`npm run build:web`), the output folder (`dist/`), single-page routing and cache headers.

- **Pushing to `master`** deploys to production, and other branches get their own preview URLs.
- **Environment variables:** set the same `EXPO_PUBLIC_*` variables in Vercel under Production and Preview. They're built into the app, so redeploy after changing them.
- **Database first:** if a change includes new migrations or Edge Function changes, run `npx supabase db push` and `npx supabase functions deploy <name>` before the app code that depends on them goes live.
- **Updates on phones:** installed apps pick up a new version the next time they're opened or brought back to the foreground. Never ask testers to clear site data: that deletes their session.

For setting up the Vercel project the first time, see [#plans/deploy-vercel.md](%23plans/deploy-vercel.md).

## Where to look next

- [PicNic Technical Design Document](https://docs.google.com/document/d/1nL-Szs9looa0cfGPAHGslWCvZwHIC8jgAn2YSd9nIDQ/edit?usp=sharing): architecture, data model and design decisions.
- [#doc/](%23doc/): the product specs (App Context, Donation DB design, Donation Form Frontend Spec) and the design mockups.
- [#doc/claude-plans/](%23doc/claude-plans/): one plan per feature, including one-off setup steps.
- [CLAUDE.md](CLAUDE.md): the current state of the app and the project's conventions.
