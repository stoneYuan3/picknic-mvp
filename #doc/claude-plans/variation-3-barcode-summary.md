# Plan: Variation 3 – barcode only + live "PickNic Summary", with the Fridge feed

Status: built on branch `v3`.

## Context
The team is comparing donation-flow variations:
- **v1 (master):** offline OFF copy auto-fills the nutrition facts; allergens are tapped by hand.
- **v2 (uncommitted):** v1, plus a scan pre-selects OFF allergens. The OFF rebuild is done: 111,076 products, 10,454 (9.4%) with allergens, 3.16 MB.
- **v3 (this plan):** the donor only records the barcode (typed or scanned). The detail page fetches nutrition and allergens live from the Open Food Facts API in a "PickNic Summary" section. There's no OFF copy on the device.

v3 also includes the Fridge feed and detail page plan (`#doc/claude-plans/fridge-feed.md`), adapted to this flow. **The database must keep working for every variation**, with no destructive changes.

**Decided:**
- one git branch per variation ("new repo" read as a new branch in this repository)
- the expiry photo is dropped in v3
- the nutrition label photo and the barcode are both optional
- **new:** an optional **ingredient list photo** (at most 1) in the form, shown on the detail page

## Technical issues found (for the team)
1. **Rate limit (15 product reads per minute per IP) and online-only viewing:** **not a concern** for the team. Only the donation flow must work offline, and it does: barcode decoding is local WebAssembly and uploads are queued. The summary fetches when a detail page opens, with a small device cache to avoid repeat calls and plain error states for offline or HTTP 429.
2. **Allergen safety (decided):** the section is titled **"PickNic Summary"**. It states clearly that the data is crowd-sourced from Open Food Facts and that viewers are responsible for checking the package, label and ingredient photos themselves. Coverage is thin (9.4% of Canadian OFF products have allergen tags), so "no allergens listed" reads as unknown.
3. **The data isn't a snapshot.** OFF entries can change or vanish after the donation. The summary shows what OFF says today, which may differ from the donated package.
4. **Coverage:** store brands and local items are often missing. The page shows "Not in Open Food Facts yet".
5. **Identification:** OFF asks for a custom User-Agent, which browsers can't set. OFF's CORS rules (checked: `Access-Control-Allow-Origin: *`) allow an `X-User-Agent` header instead, so we send `PickNic/1.0 (<contact>)`.
   - **Contact:** comes from a new `EXPO_PUBLIC_OFF_CONTACT` env var, e.g. a project email or the Vercel URL. **You choose the value.** I won't put your personal email in.
6. **Typed barcodes can have typos.** The form validates the GTIN check digit (EAN-8, UPC-A, EAN-13), so most typos are caught before submit.
7. **Server rule change:** `submit_donation` stops requiring nutrition facts for "require nutrition" categories, since v3 never sends them. v1 and v2 still enforce it in the form, but the server no longer double-checks it for them.

## 0. Git: variations as branches
**Current git state:** master is at `e2de7bf` (v1, clean history). The v2 allergen work is **uncommitted** in the working tree:
- modified: `CLAUDE.md`, `scripts/off/README.md`, `scripts/off/build_off_data.py`, `donation-form.tsx`, `nutrition-section.tsx`, `src/lib/donations/types.ts`, `src/lib/off/types.ts`
- new: `src/components/donate/notice.tsx`
- also new: `#doc/claude-plans/variation-3-barcode-summary.md`

Steps I'll run:
1. **Commit v2:** `git checkout -b v2`, then commit all v2 changes plus the saved plan docs on `v2` ("v2: barcode scan pre-selects OFF allergens"). The tracked `.pyc` change stays out of the commit, and I restore it. master stays v1.
2. **Shared migration on master:** `git checkout master`, add the non-destructive DB migration (§1) and commit it. Then `git checkout v2 && git merge master`, so v2 has the same migrations.
3. **Build v3:** `git checkout master && git checkout -b v3`, then build §2–§5 on the new **`v3`** branch and commit there ("v3: barcode + PickNic Summary, fridge feed, ingredient photo").
4. **Nothing pushed:** I don't push any branch. You push `v2` and `v3` when you want Vercel previews.
5. **Publishing:**
   - **OFF file:** you upload the rebuilt one. It's backward compatible: v1 ignores the extra field and v2 needs it.
   - **Vercel:** each pushed branch gets its own preview URL for review. Supabase Auth already allows `https://*.vercel.app/**`.

## 1. Migration (master, shared): `supabase/migrations/<ts>_donation_barcode.sql`
- **New photo kind (non-destructive widening):** replace the `donation_photos.kind` check with one that also allows `'ingredients'`:
  ```sql
  alter table public.donation_photos drop constraint donation_photos_kind_check;
  alter table public.donation_photos add constraint donation_photos_kind_check
    check (kind in ('food', 'nutrition_label', 'expiry', 'ingredients'));
  ```
  Existing rows stay valid.
- **New column:** `alter table public.donations add column barcode text check (barcode ~ '^[0-9]{8,14}$');` It's nullable.
- **Backfill:** `update donations d set barcode = n.barcode from nutrition_facts n where n.donation_id = d.id and n.barcode is not null;`
- **`create or replace function public.submit_donation`**: same signature, still backward compatible.
  - `v_barcode := coalesce(nullif(payload->>'barcode',''), nullif(payload->'nutrition_facts'->>'barcode',''))`, stored in `donations.barcode`, so v1 and v2 rows get it too
  - expiry photo: `v_expiry_count > 1` errors (was `<> 1`), so v3 sends none and v1 and v2 send one; the message is updated
  - `'ingredients'` joins the list of valid photo kinds, at most 1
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
  5. Ingredient list photo (optional, helper "A photo of the ingredients list, including any 'Contains' line.")
  6. Expiry date (typed)
  7. Barcode (optional)
  8. Submit
- **Removed from the form:** the expiry photo, the Allergens chips and the Nutrition Facts section.
- **Barcode field:** new `src/components/donate/barcode-field.tsx`.
  - a numeric `TextField` (digits only, 8–14) with a **Scan** button
  - Scan reuses the existing `BarcodeScanner` (`src/components/donate/barcode-scanner.tsx`), and the scanned value fills the field
  - check-digit helper in new `src/lib/barcode.ts` (`isValidGtin`), also used by the lookup
- **Photo kind:** `PhotoKind` gains `'ingredients'` (`src/lib/donations/types.ts`). The existing `PhotoField` with `max={1}` is reused, and `planPhotos` names it `ingredients-1.jpg`.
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
5. Ingredient list photo
6. PickNic Summary (right after the ingredient photo, so the crowd-sourced data sits next to the photos to check it against)
7. Expiry date
8. Barcode
- **Header:** "Donated by <nickname> · <date>".
- **Data from other variations:** if a donation has stored `nutrition_facts` or allergens (v1/v2 rows), an extra "Entered by the donor" block shows them. It uses the shared `donation-details.tsx` nutrition table, so all variations' data reads correctly during review.
- **Not found:** "This donation isn't available".

## 5. PickNic Summary
- **`src/lib/off/api.ts`** (new):
  - **Request:** `GET https://world.openfoodfacts.org/api/v2/product/{code}.json?fields=product_name,brands,serving_size,serving_quantity,serving_quantity_unit,nutriments,allergens_tags,traces_tags,last_modified_t` with `X-User-Agent`.
  - **Code variants:** if not found, it retries the UPC-A ↔ EAN-13 form (logic from the old `lookup.ts`); at most 2 requests.
  - **Mapping:**
    - `nutriments["<key>_100g"]` maps to the existing `NUTRIENTS` keys (`energy-kcal_100g` → `energy_kcal_100g`)
    - `allergens_tags` and `traces_tags` map through a TS copy of `ALLERGEN_MAP`, giving "Contains" and "May contain"
  - **Result:** `{ status: 'found' | 'not_found' | 'rate_limited' | 'offline', … }`.
- **`src/hooks/use-off-summary.ts`:** fetches when the detail page opens, with a small device cache (`getKV/setKV('off:<code>')`, 7 days) to avoid repeat calls.
- **Section UI** (`src/components/donation/picknic-summary.tsx`):
  - product name and brand
  - nutrition table per serving (or per 100 g/mL) via `fromPer100` / `formatNumber`; missing values show "–"
  - Contains and May-contain allergen chips, or "No allergen info on Open Food Facts – check the package"
  - **Disclaimer, at the top of the section:** "This summary is crowd-sourced from Open Food Facts and may be incomplete or not match this package. You're responsible for checking the package, nutrition label and ingredient photos yourself, especially for allergies." Plus the ODbL credit and a link to the product's OFF page.
  - states: no barcode (section hidden), not found, offline without cache, rate-limited
- **Env:** `EXPO_PUBLIC_OFF_CONTACT` in `.env.local`, added to Vercel by you.

## 6. App name is "PickNic" (v3 branch)
- **Display text:** replace "PickNic" with **"PickNic"** everywhere it's shown or documented. That's about 26 occurrences in 12 files:
  - `app.json`: `web.name`, `web.shortName`, camera and photo permission text
  - `public/manifest.json`: `name`, `short_name`
  - UI text in `auth-screen.tsx`, `screen-header.tsx`, `barcode-scanner.tsx`
  - comments in `campus-date.ts` and `build_off_data.py`
  - `CLAUDE.md` (title and body), `scripts/off/README.md`, `#plans/*.md`, `#doc/claude-plans/*.md`
  - the OFF `X-User-Agent` (`PickNic/1.0`)
- **Not renamed:** technical identifiers like the `slug`, scheme, bundle ids, the folder or repo name, storage keys and the IndexedDB name. Changing them would log users out or orphan local drafts, and none of them are visible to users.

## 7. Housekeeping
- **CLAUDE.md** on the v3 branch: describe v3 (barcode only, live summary, no OFF copy) and the variation branches.
- **`#doc/claude-plans/`:** add `variation-3-barcode-summary.md` (this plan) and note in `fridge-feed.md` that it was built on the v3 branch.
- **Dev Report.**

## Verification
- **psql (local):**
  - a v1-style payload (nutrition plus expiry photo) and a v3 payload (barcode, no nutrition, no expiry photo) are both accepted
  - two expiry photos are rejected; one `ingredients` photo is accepted, and two are rejected
  - a "require nutrition" category without nutrition is now accepted
  - `donations.barcode` is filled from `nutrition_facts.barcode` for v1 rows
  - user B reads user A's nickname but can't update it
- **Unit checks:** `isValidGtin` with known valid and invalid codes; the OFF mapping on the saved `0000380101772` response (milk).
- `npx tsc --noEmit` and `npx expo lint` on each branch.
- **Web dev on the v3 branch against the local stack:**
  - donate without an expiry photo, with a typed and with a scanned barcode, and with an ingredient photo
  - the detail page shows the ingredient photo
  - the feed shows rows
  - the detail page is in form order, and its summary loads a real product
  - a not-found product and offline (cached, and uncached) each show the right state
  - a v1-era donation shows "Entered by the donor"
- Production build plus the headless-Chrome offline check from earlier, for the feed and detail page offline.
