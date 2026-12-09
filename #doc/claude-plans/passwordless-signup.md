# Passwordless sign-up

Mockups: `#doc/draft-2-1202/signup/` (Splash screen, Receiver Sign Up, school-list). Background: APP BG 1 (`assets/images/ui/app-bg.png`).

## Why
The app is meant to be open to use and stores nothing valuable, so the sign-up has no password, code, link or email.

## Flow
1. Welcome → **Get Started** → Sign Up.
2. The student fills in:
   - first name
   - last name
   - student union (preset list)
   - student email
3. The email's domain must be one of that union's school domains. The app checks this straight away, and the server checks it again.
4. The Edge Function `student-sign-in` then:
   - creates the user (`admin.createUser`, already confirmed), or finds the existing one and updates their names and union;
   - calls `admin.generateLink({ type: 'magiclink' })`, which sends no email;
   - returns the token hash.
5. The app calls `verifyOtp({ token_hash, type: 'magiclink' })` on the device to get a session. Running it on the device spreads Supabase's per-IP token-check limit across phones.
6. Signing up again with the same email signs into the same account, with the same votes, donations and My Picks.

**Accepted trade-off:** anyone who knows a student's email can open that account and rename it.

## What's gone
- The Log in, verify-code and forgot-password screens.
- Sign-out.
- Profile's nickname, email and password rows.

Profile now changes only the first and last name (`/account/name`).

**Public name:** donations show the donor's **first name** only.

## Database: `supabase/migrations/20261205120000_passwordless_signup.sql`
- **`student_unions`** (`id`, `name`, `domains[]`, `sort`): readable by `anon`, so the list loads before sign-in.
  - Seeded from the domains in `allowed_email_domains`.
  - That table and its sign-up hook stay as an extra guard.
  - The UCW and CDM names still need checking with the team.
- **`profiles`** is now `id, first_name, last_name, student_union_id, created_at`.
  - Existing users' first name is their old nickname; their last name stays empty until they add it in Profile.
  - Users may update `first_name` and `last_name` only.
- **Destructive, on purpose:**
  - drops `nickname`, `last_voted_on` and `last_voted_food_type_id`;
  - sets every `auth.users.encrypted_password` to `''`, so no account can be signed into with a password any more.

  The older review branches (`allergen`, the original `v3`) read `profiles.nickname`, so they no longer work against this database.

## One-off setup (hosted project)
1. **Push the migrations:** `npx supabase db push`. This includes `20261206130000_student_sign_in_grants.sql`, which lets the function read `student_unions` and update `profiles`.
   - **Note:** without it, every sign-up failed with a 403 on `/rest/v1/student_unions`. In this project the service role needs an explicit `grant` on any table an Edge Function uses, even though it skips RLS.
2. **Deploy the function:** `npx supabase functions deploy student-sign-in`.
   - `verify_jwt = false` is set in `supabase/config.toml`.
   - It needs no secrets: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided by Supabase.
3. **Optional:** in **Authentication → Rate Limits**, raise "Token verifications" if many students sign up from the same campus Wi-Fi (one shared IP).
4. **Leave as they are:** session time-boxing and inactivity timeout must stay off (they are off by default and Pro-only), so sessions never end. "Confirm email" and the `{{ .Token }}` email templates no longer matter.

## Verify
- A new student with a matching union and email lands on Home. Their profile row has both names and the union.
- A mismatched union and email shows "That email doesn't belong to the student union you picked."
- Signing up again with the same email (in a private window) opens the same account and updates the names.
- `signInWithPassword` with an old password fails.
- Changing the first name in Profile changes "<name> has donated" in the Fridge Feed.
- In a production web build (`npm run build:web` + `npx serve dist`), reloading keeps the student signed in, including offline.

## Follow-up: private last name (2026-12-09)
The PM asked for the last name to be private, even from direct API calls; the student union is hidden too. Migration `20261209120000_private_profile_names.sql` revokes `select` on `profiles` and grants back only `id, first_name` (the feed's donor name). The owner reads first name, last name and union through `my_profile()` (`security definer`, the caller's row only), used by `src/hooks/use-profile.ts`. Updates are unchanged.
