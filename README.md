# Picknic

Picknic is a community food-sharing app for a campus fridge in Vancouver. Students vote each day for the food they want stocked, and donors leave packaged food in response.

It's an installable web app (PWA) built with [Expo](https://expo.dev) (React Native, Expo Router, TypeScript) on a [Supabase](https://supabase.com) backend (Postgres, Auth, Storage, Edge Functions), hosted on [Vercel](https://vercel.com).

## Run it locally

Everything runs on your machine: a local Supabase stack in Docker (Postgres, Auth, Storage, Studio and the Edge Functions) with mock data. You don't need any real API keys.

**You need:** [Node 20 or later](https://nodejs.org) and [Docker Desktop](https://www.docker.com/products/docker-desktop/), running. The Supabase CLI comes with the project's dependencies and runs through `npx supabase`.

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Start the local Supabase stack:

   ```bash
   npx supabase start
   ```

   The first run downloads the Docker images, which takes a few minutes. It then applies every migration in `supabase/migrations/` and loads the mock data in `supabase/seed.sql`:
   - the food categories and food types;
   - the student unions;
   - three demo students and some of today's votes.

3. Upload the food type photos to local Storage:

   ```bash
   npm run db:photos
   ```

4. Connect the app to the local stack. Copy `.env.example` to `.env.local`, then run:

   ```bash
   npx supabase status
   ```

   Copy the **Project URL** (`http://127.0.0.1:54321`) and the **Publishable** key into `.env.local`. These are fixed values for the local development stack, not secrets.

5. In a second terminal, serve the Edge Functions. Sign-up needs `student-sign-in`:

   ```bash
   npx supabase functions serve
   ```

6. Start the app:

   ```bash
   npm run web          # opens it in the browser (npx expo start for other targets)
   ```

7. Sign up with any name, pick a student union, and use an email on that union's domain, e.g. `you@ubc.ca` for a UBC union. No email is sent, and signing up again with the same email opens the same account.

**Useful while developing:**

| Command | What it does |
|---|---|
| http://127.0.0.1:54323 | Supabase Studio: browse tables, run SQL, see Storage |
| `npx supabase db reset` | Wipe the local database, re-apply the migrations and the mock data (then `npm run db:photos` again) |
| `npx supabase stop` | Stop the local stack |
| `npx expo lint` / `npx tsc --noEmit` | Lint / typecheck |

The service worker (offline mode and updates) only runs in production builds. To test offline behaviour:

```bash
npm run build:web
npx serve dist
```

The camera needs HTTPS or `localhost`. On your computer, `localhost` works with a webcam.

### Generate your own keys (optional)

Sign-up, voting and donating work without these. They switch on donation push notifications and the nightly photo cleanup, and you can make all of them yourself:

1. **Web Push key pair (VAPID):**

   ```bash
   npx web-push generate-vapid-keys
   ```

   Put the public key in `.env.local` as `EXPO_PUBLIC_VAPID_PUBLIC_KEY`. Put both keys in `supabase/functions/.env` (copy it from `supabase/functions/.env.example`) as `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`, and set `VAPID_SUBJECT=mailto:<your email>`. The private key must never go in `.env.local`.

2. **Webhook secrets** for `PUSH_WEBHOOK_SECRET` and `CLEANUP_WEBHOOK_SECRET`, one random value each:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Put them in `supabase/functions/.env`, then restart `npx supabase functions serve` so it picks them up.

3. **Tell the database where the functions are**, so its triggers can call them. Run this in Studio's SQL editor, using the same secrets as step 2:

   ```sql
   select vault.create_secret('http://host.docker.internal:54321', 'project_url');
   select vault.create_secret('<your PUSH_WEBHOOK_SECRET>', 'push_webhook_secret');
   select vault.create_secret('<your CLEANUP_WEBHOOK_SECRET>', 'cleanup_webhook_secret');
   ```

   `npx supabase db reset` clears these, so run them again after a reset.

`.env.local` and `supabase/functions/.env` are git-ignored. Keep it that way.

## Deploy

Vercel builds and hosts the app. `vercel.json` already sets the build command (`npm run build:web`), the output folder (`dist/`), single-page routing and cache headers.

- **Pushing to `master`** deploys to production, and other branches get their own preview URLs.
- **Environment variables:** set the `EXPO_PUBLIC_*` variables listed in `.env.example` in Vercel under Production and Preview, with the deployed Supabase project's values (not the local ones). They're built into the app, so redeploy after changing them.
- **Database first:** if a change includes new migrations or Edge Function changes, run `npx supabase db push` and `npx supabase functions deploy <name>` before the app code that depends on them goes live.
- **Updates on phones:** installed apps pick up a new version the next time they're opened or brought back to the foreground. Never ask testers to clear site data: that deletes their session.

For setting up the Vercel project the first time, see [#plans/deploy-vercel.md](%23plans/deploy-vercel.md).

## Where to look next

- [PicNic Technical Design Document](https://docs.google.com/document/d/1nL-Szs9looa0cfGPAHGslWCvZwHIC8jgAn2YSd9nIDQ/edit?usp=sharing): architecture, data model and design decisions.
- [#doc/](%23doc/): the product specs (App Context, Donation DB design, Donation Form Frontend Spec) and the design mockups.
- [#doc/claude-plans/](%23doc/claude-plans/): one plan per feature, including one-off setup steps.
- [CLAUDE.md](CLAUDE.md): the current state of the app and the project's conventions.
