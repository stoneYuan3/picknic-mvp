# Guide: PickNic sign-up and login (Supabase Auth + Expo Router)

## Context
Auth is the first feature. Every later table (`food_type.created_by`, `donations.donor_id`) points to `profiles`, and every RLS rule checks `auth.uid()`.

**Decisions:**
- Sign-up takes a nickname, email and password. The email is confirmed with a **6-digit code**, not a magic link, because a link opens a separate browser tab instead of the installed PWA.
- Only emails from **allowed academic domains** can sign up. The domains live in a database table, so they can be added without a code change, and the server enforces the rule.
- Profile design: `profiles(id, nickname, last_voted_on, created_at)`. Users may update only `nickname`.
- This is a **guide**; you build it yourself.

**Current state:** `supabase/` is empty. No Supabase packages are installed yet. `src/app/` has the starter `index.tsx` and `explore.tsx`, and the tabs come from `src/components/app-tabs.tsx` (native) and `app-tabs.web.tsx`.

---

## Part A: Supabase setup

### A1. Create the project
1. Go to supabase.com → New project. Pick a region close to Vancouver (e.g. `us-west-1`) and save the DB password in a password manager.
2. Go to Project Settings → API keys and copy the **Project URL** and the **publishable key** (`sb_publishable_…`). **Never** put the secret / service_role key in the app.

### A2. Set up the Supabase CLI (migrations in `supabase/`)
Docker isn't needed because you push straight to the hosted project.
```bash
npx supabase login
npx supabase init                       # creates supabase/config.toml
npx supabase link --project-ref <ref>   # ref is in the project URL
npx supabase migration new auth_profiles
```

### A3. Write the migration: `supabase/migrations/<timestamp>_auth_profiles.sql`
```sql
-- 1. Allowed academic email domains (configurable list)
create table public.allowed_email_domains (
  domain text primary key check (domain = lower(domain))
);
alter table public.allowed_email_domains enable row level security;
-- no policies: the app can't read or change this table; only the hook can (security definer)
insert into public.allowed_email_domains (domain) values ('student.example.ca'); -- replace with real domains

-- 2. Before User Created hook: reject sign-ups from non-academic domains
create or replace function public.hook_restrict_signup_domain(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  email_domain text := lower(split_part(event->'user'->>'email', '@', 2));
begin
  if exists (select 1 from public.allowed_email_domains where domain = email_domain) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Please sign up with your university email address.'));
end;
$$;
grant execute on function public.hook_restrict_signup_domain to supabase_auth_admin;
revoke execute on function public.hook_restrict_signup_domain from authenticated, anon, public;

-- 3. profiles (matches the DB design)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null,
  last_voted_on date,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "Users read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Users update own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- column privileges: users may update only nickname; last_voted_on changes only through cast_vote (later)
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (nickname) on public.profiles to authenticated;

-- 4. Create a profile automatically when an auth user is created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nickname)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'nickname'), ''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```
Notes:
- Users read only their own profile for now. Loosen the select policy later if the feed needs to show donor nicknames.
- Deleting an auth user removes the profile through `on delete cascade`.

Apply it with `npx supabase db push`.

### A4. Dashboard settings (hosted, not in the migration)
1. **Authentication → Auth Hooks → Before User Created:** choose Postgres → `public.hook_restrict_signup_domain`.
2. **Authentication → Sign In / Providers → Email:**
   - Enable the Email provider
   - Turn **Confirm email** on
   - Set Email OTP length to 6 and OTP expiry to 3600 s
   - Set the minimum password length to 8
3. **Authentication → Email Templates → Confirm signup:** replace the link with the code, e.g. `<p>Your PickNic code is <strong>{{ .Token }}</strong></p>`.
4. **Custom SMTP (required before real users):** the default provider only emails your Supabase team members, at about 2 per hour. Pick a free provider:
   - **Brevo** (300 emails/day; a single verified sender address works without owning a domain)
   - **Resend** (needs a domain you own)

   Enter the SMTP host, user and password under Authentication → Emails → SMTP Settings. Then raise the email rate limit under Authentication → Rate Limits.
5. **Authentication → URL Configuration:** set the Site URL to your Vercel URL once deployed. Codes don't depend on it, but Supabase requires it.

---

## Part B: Frontend setup

### B1. Install packages
```bash
npx expo install @supabase/supabase-js expo-sqlite
```
`expo-sqlite` is only used on native, to persist the session (the approach the Expo SDK 58 Supabase guide recommends). On web, use the browser's `localStorage` instead. `expo-sqlite` on web needs WASM plus COOP/COEP headers, which you don't need for a PWA.

### B2. Environment variables: `.env.local` (already gitignored by `.env*.local`)
```
EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```
Add the same two variables in Vercel → Project → Environment Variables when you deploy. Restart `npx expo start` after creating the file.

### B3. Supabase client (platform split)
`src/lib/supabase.ts` (native):
```ts
import 'expo-sqlite/localStorage/install';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  { auth: { storage: localStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } },
);

AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
```
`src/lib/supabase.web.ts` (web/PWA):
```ts
import { createClient } from '@supabase/supabase-js';

const isBrowser = typeof window !== 'undefined'; // app.json web.output is "server": no window while rendering on the server

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  { auth: { persistSession: isBrowser, autoRefreshToken: isBrowser, detectSessionInUrl: false } },
);
```
Metro picks `.web.ts` automatically, the same way the existing `app-tabs.web.tsx` works.

### B4. Auth provider: `src/providers/auth-provider.tsx`
- Use a React context that exposes `{ session, isLoading }`.
- On mount, call `supabase.auth.getSession()`, then set `isLoading = false`.
- Subscribe to `supabase.auth.onAuthStateChange((_event, session) => setSession(session))` and unsubscribe on unmount.
- **Offline:** `getSession()` reads the stored session without a network call, so a logged-in user can open the app at the fridge. Don't gate the UI on `getUser()`, which needs the network, and don't sign users out when a refresh fails for lack of a connection.

### B5. Routes: protect the app with `Stack.Protected`
Restructure `src/app/`:
```
src/app/
  _layout.tsx          root: AuthProvider + Stack with guards
  (auth)/
    _layout.tsx        Stack, headerShown: false
    sign-in.tsx
    sign-up.tsx
    verify.tsx         6-digit code entry, receives ?email=
  (app)/
    _layout.tsx        renders <AppTabs /> (moved from the root layout)
    index.tsx          moved from src/app/index.tsx
    explore.tsx        moved from src/app/explore.tsx
```
Route groups don't change URLs, so the `href="/"` and `href="/explore"` links in `app-tabs.web.tsx` keep working.

Root `_layout.tsx`:
```tsx
function RootNavigator() {
  const { session, isLoading } = useAuth();
  if (isLoading) return null; // the splash screen stays up (preventAutoHideAsync is already called)
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
// default export: <ThemeProvider><AuthProvider><AnimatedSplashOverlay /><RootNavigator /></AuthProvider></ThemeProvider>
```
The guards redirect automatically when the session changes, so the screens never call `router.replace` after login or logout.

### B6. Screens and calls
Use the existing `ThemedText` and `ThemedView` and the `Spacing` tokens from `src/constants/theme.ts`.

**Sign up** (`sign-up.tsx`): nickname, email and password fields.
- Client checks: trimmed nickname not empty, email format, password at least 8 characters.
- Call:
  ```ts
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { data: { nickname: nickname.trim() } },
  });
  ```
- `error` → show `error.message`. The hook's "Please sign up with your university email address." arrives here.
- `data.user?.identities?.length === 0` → the email is already registered. Show "You already have an account, sign in instead." Supabase hides this case on purpose.
- Otherwise → `router.push({ pathname: '/verify', params: { email } })`.

**Verify** (`verify.tsx`): a 6-digit numeric input (`keyboardType="number-pad"`, `autoComplete="one-time-code"`).
- `supabase.auth.verifyOtp({ email, token: code, type: 'email' })`. On success a session exists and the guard moves the user into `(app)`.
- Resend button: `supabase.auth.resend({ type: 'signup', email })`, with a 60 s cooldown to stay within rate limits.

**Sign in** (`sign-in.tsx`): email and password.
- `supabase.auth.signInWithPassword({ email, password })`.
- `error.code === 'email_not_confirmed'` → call `resend`, then push to `/verify`.
- `invalid_credentials` → "Email or password is incorrect."
- Add a link to sign-up.

**Sign out:** add a button on the Home screen that calls `supabase.auth.signOut()`. The guard returns the user to sign-in.

**Later (not in this step):**
- Forgot password: `resetPasswordForEmail` + `verifyOtp({ type: 'recovery' })` + `updateUser({ password })`
- An edit-nickname screen: `supabase.from('profiles').update({ nickname }).eq('id', session.user.id)`

---

## Verification
1. `npx supabase db push` succeeds. In the dashboard Table Editor, check that `profiles` and `allowed_email_domains` exist with RLS on.
2. Sign up with a non-allowed domain → you see the university-email error, and no row appears in Authentication → Users.
3. Sign up with an allowed domain → the code email arrives → the code logs you in → a `profiles` row exists with your nickname.
4. Sign out, then sign in again with the password. Signing in before confirming leads to the verify screen.
5. Reload the web app, and also turn on airplane mode → you're still logged in.
6. In the SQL editor, impersonate the user (role `authenticated`):
   - `update profiles set last_voted_on = now()` → **permission denied**
   - `update profiles set nickname = 'x'` → succeeds on your own row only
7. Run `npx expo lint` and `npx tsc --noEmit`, then test on web (`npx expo start --web`) and Expo Go.
