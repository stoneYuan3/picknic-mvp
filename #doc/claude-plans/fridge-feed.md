# Plan: Fridge feed + donation detail page (draft, on hold pending a related discussion)

## Context
Donations upload to Supabase, but the Fridge feed tab is a hard-coded empty array (`src/app/(app)/feed.tsx:13-14`) and nothing reads the `donations` table. The user wants:
- **Feed:** a vertical list of rows styled like the Donate rows. Each row has:
  - the donation's first food photo on the left
  - "<nickname> has donated <food title>"
  - a **View** button
- **View** opens a detail page that uses the donate form's layout and field order, read-only.

App Context: the feed shows donated items, and expired items are unpublished from it. So the feed lists only donations with `expires_on >= today` (campus time).

## Backend blockers and how they're handled
**1. Nickname: decided, open up `profiles` to reading.**
- The `profiles` select policy is own-row only (`20261121212153_auth_profiles.sql:39`), so other donors' nicknames come back null.
- You confirmed it's fine for any logged-in user to read all profile rows, including `last_voted_on`.
- New migration `supabase/migrations/<ts>_profiles_public_read.sql` (via `npx supabase migration new profiles_public_read`):
  ```sql
  -- Nicknames show on the Fridge feed and donation pages, so logged-in users can read every profile
  drop policy "Users read own profile" on public.profiles;
  create policy "Logged-in users read profiles" on public.profiles
    for select to authenticated using (true);
  ```
- `grant select on profiles to authenticated` already exists (`20261122200242_grant_api_access.sql`). The update policy stays own-row, and only `nickname` can be updated.
- With this, no custom functions are needed: the app reads with normal PostgREST embedded selects. `donations.donor_id → profiles.id` is a foreign key, so `profiles(nickname)` can be embedded directly.

**2. Photos: signed URLs.**
- `donation-photos` is a private bucket. Its storage select policy already lets any logged-in user read every object, but there's no public URL to put in `<Image>`.
- After loading, the app calls `supabase.storage.from('donation-photos').createSignedUrls(paths, 3600)` once for all visible paths and gets back `…/object/sign/…?token=` URLs that `expo-image` loads normally.
- URLs last 1 hour and are re-signed on every refresh (tab focus, Retry). Only paths are cached on the device, never URLs. Offline, photos show the grey placeholder.
- **Why not a public bucket:** photos and paths containing user ids would be reachable by anyone on the internet without logging in.
- **Cost:** signed URLs cost nothing. There are no image transforms on the free tier, but uploads are already resized JPEGs (`src/lib/photos.ts`).

## 1. Data layer
- **`src/lib/donations/feed.ts`** (new):
  - **`fetchFeed()`:**
    ```ts
    supabase.from('donations')
      .select('id, item_name, donated_at, donor:profiles(nickname), donation_photos(path, kind, sort_order)')
      .gte('expires_on', campusToday())          // expired items are unpublished (App Context)
      .order('donated_at', { ascending: false })
      .limit(200)
    ```
    The first food photo (`kind = 'food'`, lowest `sort_order`) is picked client-side.
  - **`fetchDonation(id)`:**
    ```ts
    supabase.from('donations')
      .select('*, donor:profiles(nickname), food_type(name), donation_photos(*), donation_allergens(allergens(code, label, sort_order)), nutrition_facts(*)')
      .eq('id', id).maybeSingle()
    ```
    Expired donations stay readable, for the later My Donations page.
  - **`signPhotoUrls(paths)`:** returns a path → URL map.
- **`src/hooks/use-fridge-feed.ts`** (new):
  - cache-first like `src/hooks/use-food-catalog.ts`, using `getKV`/`setKV` from `@/lib/local-db`, so the last feed shows offline
  - refreshes on tab focus with `useFocusEffect` from `expo-router`, so a just-uploaded donation appears
  - exposes `reload`
- **`src/hooks/use-donation.ts`** (new): loads the detail, cache-first per id (`donation:<id>`), and signs its photo URLs.

## 2. Feed UI
- **`src/components/feed-row.tsx`** (new; replaces the unused `feed-card.tsx`, which is deleted):
  - same card as `food/food-type-row.tsx`, with the 56 px photo
  - text: "**nickname** has donated **title**" (`numberOfLines={2}`). If the donor deleted their account, the nickname is null and shows as "Someone".
  - **View** `Button` with `accessibilityLabel="View <title>"`
- **`src/app/(app)/feed.tsx`:**
  - `FlatList` of `FeedRow` (column with gap), like `donate.tsx`
  - View → `router.push({ pathname: '/donation/[id]', params: { id } })`
  - loading and error states with Retry
  - empty state keeps "No donations yet. Be the first!" and **Donate food**
  - **Donate food** also stays above a non-empty list

## 3. Detail page: `src/app/donation/[id].tsx` (new)
- Registered in `src/app/_layout.tsx` inside the logged-in `Stack.Protected`.
- **Header:** like `donation/new.tsx` (title "Donation" with a close `x`), plus "Donated by <nickname> · <date>".
- **Body:** a read-only `ScrollView` in the form's order, using the `FormField` labels:
  1. Title
  2. Food type
  3. Food photos
  4. Nutrition facts photo (if present)
  5. Expiry date photo
  6. Expiry date
  7. Allergens: read-only chips, or "None listed"
  8. Nutrition facts
- **Nutrition facts:**
  - `NUTRIENTS` order from `src/lib/nutrition.ts`
  - per-serving values via `fromPer100(value, unit, serving_quantity)` and `formatNumber(…, def.decimals)`
  - "Per <serving_size>", or "Per 100 g/mL" when there's no serving
  - null shows "–", never 0
  - "Nutrition data from Open Food Facts (ODbL)" when `source = 'open_food_facts'`
  - "Not provided" when there's no row
- **Shared component:** read-only photos and the nutrition table go in `src/components/donation/donation-details.tsx`, for reuse by My Donations.
- **Edge cases:** not found shows "This donation isn't available"; offline without a cache shows the error with Retry.

## 4. Housekeeping
- **CLAUDE.md:** update "Current phase" to say the Fridge feed is built and My Donations is next.
- **Dev Report.**

## Verification
- **Local psql:**
  - user B can read user A's nickname after the migration
  - user B still can't update it
  - anon can't read profiles
- `npx tsc --noEmit` and `npx expo lint` pass; regenerate typed routes by briefly running `expo start`.
- **Web dev against the local stack:**
  - the feed shows rows with photos, newest first
  - an expired row is hidden
  - View opens the detail page in form order
  - per-serving values match what was typed in
  - going offline shows the cached feed
