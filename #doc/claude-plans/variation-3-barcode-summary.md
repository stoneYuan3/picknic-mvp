# Plan: Variation 3 – barcode only + live "PicNic Summary", with the Fridge feed

Status: planned, not started (on hold while v2 is finished).

## Context
The team is comparing donation-flow variations:
- **v1 (master):** offline OFF copy auto-fills the nutrition facts; allergens are tapped by hand.
- **v2 (uncommitted):** v1, plus a scan pre-selects OFF allergens. The OFF rebuild is done: 111,076 products, 10,454 (9.4%) with allergens, 3.16 MB.
- **v3 (this plan):** the donor only records the barcode (typed or scanned). The detail page fetches nutrition and allergens live from the Open Food Facts API in a "PicNic Summary" section. There's no OFF copy on the device.

v3 also includes the Fridge feed and detail page plan (`#doc/claude-plans/fridge-feed.md`), adapted to this flow. **The database must keep working for every variation**, with no destructive changes.

**Decided:**
- one git branch per variation
- the expiry photo is dropped in v3
- the nutrition label photo and the barcode are both optional

## Technical issues found (for the team)
1. **Rate limit: 15 product reads per minute per IP** (OFF API docs). Students on campus Wi-Fi may share one public IP, so 15 detail-page opens a minute across the whole campus could get throttled (HTTP 429) or even IP-banned.
   - **Mitigation:**
     - fetch only when a detail page opens, not in the feed
     - one request with a `fields=` filter
     - cache per barcode on the device for 7 days
     - a friendly "try again in a minute" on 429
   - **If it bites:** add a $0 Supabase Edge Function that proxies OFF and shares the cache between users. Not in this plan.
2. **Viewing isn't offline-first.** Donating still works offline: barcode decoding is local WebAssembly and the upload is queued. But a summary needs internet the first time each product is viewed, so a student at the fridge without signal sees "Connect to load the summary" unless they opened it before.
3. **Allergen safety.** The data is crowd-sourced, nobody checks it against the actual package, and coverage is thin: only 9.4% of Canadian OFF products have allergen tags. "No allergens listed" must read as **unknown**, never "allergen-free". The section carries a clear disclaimer and points to the label photo.
4. **The data isn't a snapshot.** OFF entries can change or vanish after the donation. The summary shows what OFF says today, which may differ from the donated package.
5. **Coverage:** store brands and local items are often missing. The page shows "Not in Open Food Facts yet".
6. **Identification:** OFF asks for a custom User-Agent, which browsers can't set. OFF's CORS rules (checked: `Access-Control-Allow-Origin: *`) allow an `X-User-Agent` header instead, so we send `PicNic/1.0 (<contact>)`.
   - **Contact:** comes from a new `EXPO_PUBLIC_OFF_CONTACT` env var, e.g. a project email or the Vercel URL. **You choose the value.** I won't put your personal email in.
7. **Typed barcodes can have typos.** The form validates the GTIN check digit (EAN-8, UPC-A, EAN-13), so most typos are caught before submit.
8. **Server rule change:** `submit_donation` stops requiring nutrition facts for "require nutrition" categories, since v3 never sends them. v1 and v2 still enforce it in the form, but the server no longer double-checks it for them.

## 0. Git: variations as branches
1. On a new branch `variation/off-allergens`, commit the current uncommitted v2 work (allergen pre-select). master stays v1.
2. On **master**, add the shared, non-destructive DB migration (§1), commit, and merge master into `variation/off-allergens`. That way every branch has the same migrations.
3. Create `variation/barcode-summary` from master and build §2–§5 there.
4. **Publishing:**
   - **OFF file:** you upload the rebuilt one. It's backward compatible: v1 ignores the extra field and v2 needs it.
   - **Vercel:** each pushed branch gets its own preview URL for review. Supabase Auth already allows `https://*.vercel.app/**`.

## 1. Migration (master, shared): `supabase/migrations/<ts>_donation_barcode.sql`
- **New column:** `alter table public.donations add column barcode text check (barcode ~ '^[0-9]{8,14}$');` It's nullable.
- **Backfill:** `update donations d set barcode = n.barcode from nutrition_facts n where n.donation_id = d.id and n.barcode is not null;`
- **`create or replace function public.submit_donation`**: same signature, still backward compatible.
  - `v_barcode := coalesce(nullif(payload->>'barcode',''), nullif(payload->'nutrition_facts'->>'barcode',''))`, stored in `donations.barcode`, so v1 and v2 rows get it too
  - expiry photo: `v_expiry_count > 1` errors (was `<> 1`), so v3 sends none and v1 and v2 send one; the message is updated
  - remove the `require_nutritions` server check (issue 8); the food type existence check stays
  - `nutrition_facts` and allergens stay optional inputs, as today
- **Profiles readable** (from the feed plan): drop "Users read own profile" and create "Logged-in users read profiles" (`using (true)`) for nicknames.
- **Nothing dropped:** no tables or columns are removed. Only the profiles select policy is replaced, which widens access.
- **Rollout:** apply locally (`migration up`) and test with psql. You run `db push --remote`.

## 2. v3 donate form (branch `variation/barcode-summary`)
- **Order:**
  1. Title
  2. Food type
  3. Food photos (1–2)
  4. Nutrition facts photo (optional)
  5. Expiry date (typed)
  6. Barcode (optional)
  7. Submit
- **Removed from the form:** the expiry photo, the Allergens chips and the Nutrition Facts section.
- **Barcode field:** new `src/components/donate/barcode-field.tsx`.
  - a numeric `TextField` (digits only, 8–14) with a **Scan** button
  - Scan reuses the existing `BarcodeScanner` (`src/components/donate/barcode-scanner.tsx`), and the scanned value fills the field
  - check-digit helper in new `src/lib/barcode.ts` (`isValidGtin`), also used by the lookup
- **Data and validation:**
  - `src/lib/donations/types.ts`: `barcode?: string`, optional so older drafts stay valid
  - `src/lib/donations/validate.ts`: `FIELD_ORDER` becomes `itemName, foodType, foodPhotos, expiresOn, barcode`; the barcode error appears only when it's non-empty and invalid
  - `src/lib/donations/payload.ts`: `barcode`, `allergen_codes: []`, `nutrition_facts: null`
- **OFF copy removed:**
  - `background-sync.tsx` drops `syncOffData`
  - a one-time `clearOffProducts()` frees the ~14 MB OFF table if an earlier variation filled it
  - unused v1 files are deleted on this branch: `nutrition-section.tsx`, `allergen-chips.tsx`, `nutrition-state.ts`, `off/sync.ts`, `off/lookup.ts`
  - `nutrition.ts` stays for display

## 3. Fridge feed (from `fridge-feed.md`, unchanged in substance)
- **Data:** `src/lib/donations/feed.ts`, `use-fridge-feed.ts` (cache-first, refreshes on focus), signed photo URLs.
- **UI:** `feed-row.tsx` (photo · "**nickname** has donated **title**" · **View**) and `feed.tsx`. The query hides expired donations and lists them newest first.
- **Offline photos:** a service worker cache keyed by path (token stripped) on web, and the expo-image `cacheKey` on native.

## 4. Detail page `src/app/donation/[id].tsx`, in the v3 form order
1. Title
2. Food type
3. Food photos
4. Nutrition facts photo
5. Expiry date
6. Barcode
7. PicNic Summary
- **Header:** "Donated by <nickname> · <date>".
- **Data from other variations:** if a donation has stored `nutrition_facts` or allergens (v1/v2 rows), an extra "Entered by the donor" block shows them. It uses the shared `donation-details.tsx` nutrition table, so all variations' data reads correctly during review.
- **Not found:** "This donation isn't available".

## 5. PicNic Summary
- **`src/lib/off/api.ts`** (new):
  - **Request:** `GET https://world.openfoodfacts.org/api/v2/product/{code}.json?fields=product_name,brands,serving_size,serving_quantity,serving_quantity_unit,nutriments,allergens_tags,traces_tags,last_modified_t` with `X-User-Agent`.
  - **Code variants:** if not found, it retries the UPC-A ↔ EAN-13 form (logic from the old `lookup.ts`); at most 2 requests.
  - **Mapping:**
    - `nutriments["<key>_100g"]` maps to the existing `NUTRIENTS` keys (`energy-kcal_100g` → `energy_kcal_100g`)
    - `allergens_tags` and `traces_tags` map through a TS copy of `ALLERGEN_MAP`, giving "Contains" and "May contain"
  - **Result:** `{ status: 'found' | 'not_found' | 'rate_limited' | 'offline', … }`.
- **`src/hooks/use-off-summary.ts`:** device cache `getKV/setKV('off:<code>')` for 7 days, cache-first, refreshed when online.
- **Section UI** (`src/components/donation/picnic-summary.tsx`):
  - product name and brand
  - nutrition table per serving (or per 100 g/mL) via `fromPer100` / `formatNumber`; missing values show "–"
  - Contains and May-contain allergen chips, or "No allergen info on Open Food Facts – check the package"
  - **Disclaimer:** "From Open Food Facts, a crowd-sourced database. It may not match this package – always check the label." Plus the ODbL credit and a link to the product's OFF page.
  - states: no barcode (section hidden), not found, offline without cache, rate-limited
- **Env:** `EXPO_PUBLIC_OFF_CONTACT` in `.env.local`, added to Vercel by you.

## 6. Housekeeping
- **CLAUDE.md** on the v3 branch: describe v3 (barcode only, live summary, no OFF copy) and the variation branches.
- **`#doc/claude-plans/`:** add `variation-3-barcode-summary.md` (this plan) and note in `fridge-feed.md` that it was built on the v3 branch.
- **Dev Report.**

## Verification
- **psql (local):**
  - a v1-style payload (nutrition plus expiry photo) and a v3 payload (barcode, no nutrition, no expiry photo) are both accepted
  - two expiry photos are rejected
  - a "require nutrition" category without nutrition is now accepted
  - `donations.barcode` is filled from `nutrition_facts.barcode` for v1 rows
  - user B reads user A's nickname but can't update it
- **Unit checks:** `isValidGtin` with known valid and invalid codes; the OFF mapping on the saved `0000380101772` response (milk).
- `npx tsc --noEmit` and `npx expo lint` on each branch.
- **Web dev on the v3 branch against the local stack:**
  - donate without an expiry photo, with a typed and with a scanned barcode
  - the feed shows rows
  - the detail page is in form order, and its summary loads a real product
  - a not-found product and offline (cached, and uncached) each show the right state
  - a v1-era donation shows "Entered by the donor"
- Production build plus the headless-Chrome offline check from earlier, for the feed and detail page offline.
