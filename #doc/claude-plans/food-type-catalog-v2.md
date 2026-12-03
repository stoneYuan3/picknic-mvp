# Food type overhaul: new catalogue, calories + pack size, photo placeholder

## Context
Reference: `#doc/draft-2-1202/food-type/`. This round makes four changes:
- The category and food type presets are replaced by the list in `Final App Categories (8 Core Categories).docx`.
- Dietary is dropped from the food type page and the Request form. In its place come two fields, **calories** (one serving) and **pack size** (typical package). They're optional for custom types; I'll fill them in for official ones.
- Only 6 types get a real photo: bread, oat milk, orange juice, ice cream, eggs and yogurt. Every other type shows `empty-item-placeholder-mascot.png` on light teal `#E8F4F0`.
- Database data is test data: keep `profiles` and wipe the rest as needed.

## 1. Migration `supabase/migrations/20261204090000_food_catalog_v2.sql`
Schema changes are additive only. The `dietary` and `hidden` columns stay in the database so other branches keep working; this branch just stops using `dietary`.
1. `alter table food_type add column if not exists calories integer check (calories between 0 and 5000) not valid, add column if not exists package_size text check (char_length(package_size) <= 40) not valid;`. The existing insert policy and grant already cover new columns on insert, and custom types stay non-updatable for them, the same as `donation_standard`.
2. **The docx is the single source of truth.** Every food type and category in the database now is deleted: official, hidden and student-created custom types, and old categories (Dairy, Bakery, Frozen Foods…). Afterwards only the 8 categories and 46 types below exist. Wipe in FK order: `delete from donations` (cascades `donation_photos`, `donation_allergens` and `donation_nutrition`), `delete from votes`, `update profiles set last_voted_food_type_id = null`, `delete from food_type`, `delete from food_category`. `profiles`, `allowed_email_domains`, `allergens` and push subscriptions are kept.
3. Insert the 8 categories. `require_nutritions` is false only for Fresh Produce.
4. Insert the 46 official types (table below). Each gets `donation_standard` by storage: refrigerated / frozen / shelf. The 6 photos use `photo_path = 'official/v2/<slug>.jpg'`. The `v2/` folder avoids stale CDN and expo-image caches for the old `oat-milk.jpg` / `ice-cream.jpg`. The others get `photo_path = null`. All have `hidden = false`.
5. The header comment lists the one-off steps:
   - Upload the 6 JPGs to `food-type-photos/official/v2/`.
   - Optionally empty the orphaned Storage files (`donation-photos`, `food-type-photos/custom/`), since SQL can't delete Storage objects.
   - Push the migration before deploying the app, because the app selects the new columns.

**Catalogue.** Names are cleaned to tile-friendly title case. The docx's "sealed/unopened" qualifiers move into the donation standard. "Pasta" appears in two categories, so the Ready-to-Eat one becomes Pasta Bowl and the Pantry one Dry Pasta. "Currey" becomes Curry. Each type below is listed as name (pack size, calories per serving); 📷 marks a real photo.
- **Fresh Produce:**
  - Apples (1.4 kg bag, 95)
  - Bananas (1 bunch, about 1 kg, 105)
  - Oranges (1.4 kg bag, 60)
  - Potatoes (4.5 kg bag, 110)
  - Onions (1.4 kg bag, 45)
  - Baby Carrots (454 g bag, 35)
  - Bell Peppers (3-pack, 30)
- **Dairy, Eggs & Alternatives:**
  - Milk (2 L carton, 130)
  - Oat Milk 📷 (1 L carton, 120)
  - Soy Milk (1.89 L carton, 110)
  - Yogurt 📷 (650 g tub, 150)
  - Block Cheese (400 g block, 120)
  - Butter (454 g block, 100)
  - Eggs 📷 (carton of 12, 70)
- **Ready-to-Eat:**
  - Sandwiches (1 sandwich, 350)
  - Salads (1 bowl, 200)
  - Wraps (1 wrap, 400)
  - Hummus & Dips (227 g tub, 70)
  - Pasta Bowl (1 bowl, 300 g, 400)
  - Curry (1 bowl, 300 g, 350)
  - Noodles (1 cup, 85 g, 380)
- **Bakery & Breads:**
  - Sliced Bread 📷 (675 g loaf, 90)
  - Bagels (6-pack, 250)
  - Tortillas (10-pack, 140)
  - Muffins (4-pack, 380)
  - Pita Bread (6-pack, 165)
- **Pantry & Dry Goods:**
  - Dry Pasta (900 g box, 200)
  - Rice (2 kg bag, 160)
  - Canned Beans & Soup (540 mL can, 220)
  - Peanut Butter (1 kg jar, 190)
  - Cereal (400 g box, 150)
  - Sauces & Condiments (680 mL jar, 70)
- **Snacks:**
  - Granola Bars (6-bar box, 130)
  - Chips (200 g bag, 150)
  - Crackers (200 g box, 140)
  - Nuts (300 g bag, 170)
  - Trail Mix (400 g bag, 150)
- **Beverages:**
  - Juice 📷 (orange juice photo; 1 L carton, 110)
  - Sparkling Water (12 × 355 mL, 0)
  - Iced Tea (2 L bottle, 90)
  - Shelf-Stable Milk (1 L carton, 130)
  - Soda (12 × 355 mL, 150)
- **Frozen Foods:**
  - Frozen Vegetables (750 g bag, 60)
  - Frozen Fruit (600 g bag, 70)
  - Frozen Waffles (8-pack, 180)
  - Ice Cream 📷 (1.5 L tub, 140)

## 2. Photos
Centre-crop the 6 source JPEGs (2752×1536) to 600×600 JPEG (q≈80, about 40 KB like the current set) with a PowerShell System.Drawing script in the scratchpad. Output goes to `#doc/assets/food-types/v2/`: `sliced-bread`, `oat-milk`, `juice`, `ice-cream`, `eggs`, `yogurt`. The sources are `wheat bread`, `oat mix`, `orange juice`, `ice cream`, `eggs` and `yogurt`.

## 3. App
- **Placeholder:** new `src/components/food/food-photo.tsx` `FoodPhoto({ uri })`. It's an absolute-fill layer: the photo (`expo-image`, cover) when `uri` is set, else a `#E8F4F0` fill with `assets/images/ui/empty-item-placeholder-mascot.png` centred (contain, ~55% width). Add `photoPlaceholder: '#E8F4F0'` to `Colors` in `src/constants/theme.ts`. It replaces the `uri ? <Image…/> : null` pattern in:
  - `src/components/food/food-type-tile.tsx`
  - `src/app/food-type/[id].tsx` (hero)
  - `src/components/vote/picks-locked-modal.tsx` (replaces the check-icon fallback)
  - `src/components/donate/donation-banner.tsx` (thumb)
  - `src/app/food-type/new.tsx` (`FoodTypeCard` thumb)
- **Types and data:** in `src/hooks/use-food-catalog.ts`, remove `dietary` from `FoodType` and add `calories?: number | null` and `package_size?: string | null`. The `fetchCatalog` select changes to match. The `hidden` filter stays, harmless.
- **Food type page** `src/app/food-type/[id].tsx` (`Item detail page.png`): the Dietary row goes. Rows become **Pack Size** (when set) and **Donation Standard**. Calories show as the hero mascot's yellow bubble, "Calories: 200" (`Mascot bubble`, accent), when set. The "Calories: N" text is also in the page's accessibility label.
- **Request form** `src/app/food-type/new.tsx` + `src/lib/food-types.ts`:
  - Remove `Dietary`, `DIETARY_LABELS` and the toggle.
  - Add two optional fields, "Pack size" (text, ≤ `PACK_SIZE_MAX = 40`) and "Calories per serving" (number keyboard, whole number 0–5000).
  - `foodTypeErrors` validates both only when filled. `createFoodType` inserts `calories` / `package_size` (null when empty) and no longer sends `dietary`.
  - The "Food Type Added" card rows become Category, Pack size, Calories and Donation standard, with "—" when empty.
  - Check `option-toggle.tsx`'s comment (it stays used by "Is the item sealed?").
- Grep for leftover `dietary` / `DIETARY` and remove them.

## 4. Docs
- In CLAUDE.md, update the "Official food types…" bullet: the new catalogue migration, the placeholder for types without a photo (no longer hidden), calories and pack size, and the one-off upload to `official/v2/`. Update the custom food types bullet too: dietary is gone and pack size and calories are optional.
- Save the plan as `#doc/claude-plans/food-type-catalog-v2.md`.

## Verification
- `npx tsc --noEmit` and `npx expo lint`, plus a web export to check that everything bundles.
- Grep `src/` for `dietary`: no hits.
- After `supabase db push` and the photo upload:
  - Vote and Donation show 8 category chips and 46 types.
  - The 6 types have real photos and the rest the teal mascot placeholder.
  - The food type page shows Pack Size and the Calories bubble, with no Dietary.
  - The Request form works with and without the optional fields.
  - Voting and donating still work on the new types.
  - Profiles and sign-in are unaffected.
