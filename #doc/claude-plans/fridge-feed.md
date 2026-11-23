# Plan: Fridge feed + donation detail page

Status: planned, not started. Updated after the offline cold-start fix (saved login + precached fonts).

## Context
Donations upload to Supabase, but the Fridge feed tab is a hard-coded empty array (`src/app/(app)/feed.tsx:13-14`) and nothing reads the `donations` table. The user wants:
- **Feed:** a vertical list of rows styled like the Donate rows. Each row has:
  - the donation's first food photo on the left
  - "<nickname> has donated <food title>"
  - a **View** button
- **View** opens a detail page that uses the donate form's layout and field order, read-only.

App Context: expired items are unpublished from the feed, so the feed lists only donations with `expires_on >= today` (campus time).

## What the offline fix changes for this plan
- **The app now opens signed in while offline,** so people will see the feed and detail page at the fridge, where there's often no internet. Offline behaviour matters more than before.
- **No change needed:**
  - The data layer already falls back to a device cache.
  - The new route's JS chunk is precached automatically (`generate-sw.mjs` globs every `.js`).
  - Supabase renews an expired token by itself before the first request once online.
  - `AUTH_STORAGE_KEY` and the removed `isLoading` don't touch anything in this plan.
- **One addition (§4): keep photos available offline.** Before, offline photos were simply grey placeholders. A signed URL has a new `?token=` every time it's created, so normal caching never matches. The fix is to cache photos by their storage path instead.

## Backend
**Nickname: open up `profiles` to reading (decided).**
- New migration `supabase/migrations/<ts>_profiles_public_read.sql`:
  ```sql
  -- Nicknames show on the Fridge feed and donation pages, so logged-in users can read every profile
  drop policy "Users read own profile" on public.profiles;
  create policy "Logged-in users read profiles" on public.profiles
    for select to authenticated using (true);
  ```
- The select grant already exists. The update policy stays own-row (nickname only).
- Reads use normal PostgREST embeds (`donor:profiles(nickname)` via the `donations.donor_id` foreign key).

**Photos: signed URLs.**
- `donation-photos` is private; any logged-in user can read every object.
- The app makes one `createSignedUrls(paths, 3600)` call per load and re-signs on every refresh.
- Only paths are stored in the device cache, never URLs.

## 1. Data layer
- **`src/lib/donations/feed.ts`** (new):
  - **`fetchFeed()`:**
    ```ts
    supabase.from('donations')
      .select('id, item_name, donated_at, donor:profiles(nickname), donation_photos(path, kind, sort_order)')
      .gte('expires_on', campusToday())
      .order('donated_at', { ascending: false })
      .limit(200)
    ```
    The first food photo is picked client-side.
  - **`fetchDonation(id)`:**
    ```ts
    .select('*, donor:profiles(nickname), food_type(name), donation_photos(*), donation_allergens(allergens(code, label, sort_order)), nutrition_facts(*)')
    .eq('id', id).maybeSingle()
    ```
  - **`signPhotoUrls(paths)`:** returns a path → URL map.
- **`src/hooks/use-fridge-feed.ts`** (new):
  - cache-first like `use-food-catalog.ts`, using `getKV`/`setKV`
  - refreshes on tab focus with `useFocusEffect`
  - exposes `reload`
- **`src/hooks/use-donation.ts`** (new): cache-first per id (`donation:<id>`).
- **Detail cache:** the feed caches each listed donation's id and summary, so opening a detail page offline shows at least the title and nickname. Full detail shows if it was viewed online before.

## 2. Feed UI
- **`src/components/feed-row.tsx`** (new; replaces the unused `feed-card.tsx`):
  - same card as `food/food-type-row.tsx`, with the 56 px photo
  - "**nickname** has donated **title**", with "Someone" if the account was deleted
  - **View** button
- **`src/app/(app)/feed.tsx`:**
  - `FlatList` column of `FeedRow`
  - View → `/donation/[id]`
  - loading and error states with Retry, plus an "Offline: showing saved feed" note when showing cached data
  - empty state, with **Donate food** kept above the list

## 3. Detail page: `src/app/donation/[id].tsx` (new)
- Registered in `src/app/_layout.tsx` inside the logged-in `Stack.Protected`.
- **Header:** like `donation/new.tsx`, plus "Donated by <nickname> · <date>".
- **Read-only body** in form order:
  1. Title
  2. Food type
  3. Food photos
  4. Nutrition facts photo
  5. Expiry date photo
  6. Expiry date
  7. Allergens
  8. Nutrition facts
- **Nutrition facts:**
  - per serving via `fromPer100` / `formatNumber` in `src/lib/nutrition.ts`, in `NUTRIENTS` order
  - null shows "–"
  - OFF (ODbL) credit when `source = 'open_food_facts'`
- **Shared component:** `src/components/donation/donation-details.tsx`, for reuse by My Donations.
- **Not found:** shows "This donation isn't available".

## 4. Offline photos (new)
- **Web (PWA), `scripts/pwa/generate-sw.mjs`:** a second `runtimeCaching` entry for `/storage/v1/object/sign/donation-photos/`:
  - `CacheFirst`, `cacheName: 'donation-photos'`
  - a small Workbox plugin with `cacheKeyWillBeUsed`, which strips `?token=…` so the cache key is the path; a re-signed URL then hits the cached photo
  - `expiration: { maxEntries: 150, maxAgeSeconds: 14 days }` keeps storage bounded; photos are ≤2 MB each and usually much smaller
  - `cacheableResponse: { statuses: [200] }`
- **Native:** `expo-image` with `source={{ uri: signedUrl, cacheKey: path }}` and `cachePolicy="disk"`, the same idea through expo-image's own cache.
- **Offline images:** the app needs a URL to request even offline. When a fresh URL can't be signed, it uses a fallback URL built from the path, `${SUPABASE_URL}/storage/v1/object/sign/donation-photos/${path}`. That URL is just a cache key: the service worker or expo-image answers it from its cache. If the photo was never cached, the grey placeholder shows as before.
- **Privacy:** cached photos stay on that device; only logged-in users could load them in the first place.

## 5. Housekeeping
- **CLAUDE.md:** update "Current phase".
- **Dev Report.**

## Verification
- **psql:** user B reads user A's nickname but can't update it; anon reads nothing.
- `npx tsc --noEmit` and `npx expo lint`; regenerate typed routes.
- **Web dev against the local stack:**
  - the feed is newest first, with expired rows hidden
  - View opens the detail page in form order
  - per-serving values match what was entered
- **Production build** (`npm run build:web` + `npx serve dist --single`, the headless-Chrome CDP script from the offline fix):
  - online visit to the feed and one detail page
  - offline cold start: the feed and that detail page show their saved data with photos, and an unseen detail page shows the summary or the not-available message
