<!-- Approved plan, copied for the next session. As built: matches the plan below. -->
# Custom food types ("Request" an item)

## Context
Students and donors can only pick from the seeded food types. The database already allows custom types: `food_type.created_by` holds the creator, RLS lets users insert their own, and insert is granted. But no UI exists, and there's no way to upload a photo for a custom type. The `food-type-photos` bucket is public-read and has no upload policy.

This adds a **Request** flow that looks and behaves like the donate flow: same header, progress dashes, photo frame and footer buttons.
1. **Photo:** take one photo or choose one from the gallery.
2. **Details:** name, category, dietary type and donation standard. The donation standard is prefilled with the default.
3. **Confirmation:** "Home" and "Add More" (a fresh request).

**Entry point:** on the Vote and Donation tabs, the floating mascot's speech bubble says "Don't see an item listed?" and has a **Request** button.

Decided with the user:
- Category is a required field.
- The entry point is the mascot bubble on both tabs.
- The confirmation page has Home and Add More.

Defaults I chose:
- **Needs internet,** like voting. The type is created on "Submit". If the user is offline, an error appears and the entries stay on the page.
- **The new type is live at once** for everyone: it shows in All, in search and on the Vote page, with "No votes". There is no moderation for now.

## Changes

### 1. Migration `supabase/migrations/20261201120000_custom_food_types.sql` (non-destructive; must land on `master` first)
- **Storage policies** on `storage.objects` for bucket `food-type-photos`:
  - Authenticated users may **insert** under `custom/<their uid>/…`, checked with `storage.foldername(name)[1] = 'custom'` and `[2] = auth.uid()::text`.
  - They may **delete** their own files in the same folder, which is used to clean up if the row insert fails.
- **`food_type` checks,** added `not valid` so existing rows aren't rechecked:
  - `char_length(btrim(name)) between 1 and 40`
  - `char_length(donation_standard) <= 200`
- **Case-insensitive name uniqueness:** a unique index on `lower(btrim(name))`. The seeded names are already unique this way. This stops a second "milk" from being added next to "Milk".

### 2. `src/lib/food-types.ts` (new)
- `DEFAULT_DONATION_STANDARD = 'Unopened, sealed and before the best-before date'`. Same value as the column default in `20261129180000_voting.sql`.
- `DIETARY_LABELS`, moved here from `src/app/food-type/[id].tsx` so the details page, the confirmation page and the food type page share it.
- `foodTypeErrors(input, existing: FoodType[])`:
  - Name: required, at most 40 characters, and not already taken (case-insensitive, checked against the cached catalog).
  - Category: required.
  - Dietary: required.
  - Standard: required, at most 200 characters.
- `createFoodType({ name, categoryId, dietary, donationStandard, photoRef })`:
  1. Generate an id with `randomUUID()`.
  2. Upload `getPhotoBody(photoRef)` to `custom/<uid>/<id>.jpg` as `image/jpeg`, the same as `upload-queue.ts`.
  3. Insert the `food_type` row with `created_by = uid` and `photo_path`.
  4. If the insert fails, remove the uploaded file.
  5. Map errors to friendly text: a network error says to connect to the internet; `23505` says "That food type already exists". This reuses `isNetworkError` from `src/lib/errors.ts`.

### 3. `src/hooks/use-food-catalog.ts`
- Add `refreshFoodCatalog()`. It uses a module-level set of listeners, and every mounted `useFoodCatalog` reloads when it's called. The Donation and Vote tabs stay mounted, so a new type would otherwise only appear after a restart.

### 4. Shared UI
- **`src/components/brand/floating-mascot.tsx`:** `bubble` accepts a `ReactNode` (`Mascot` already does).
- **`src/components/brand/request-bubble.tsx` (new):** the text "Don't see an item listed?" plus a small **Request** button that runs `router.push('/food-type/new')`. Used in `(app)/donate.tsx` and `(app)/vote.tsx` as `<FloatingMascot bubble={<RequestBubble />} />`.
- **`src/components/ui/option-toggle.tsx` (new):** the No/Yes pill pair from `item-details-step.tsx`, made generic: `options: {label, value}[]`, `value`, `invalid`, `onChange`. `SealedToggle` becomes a thin use of it, and the dietary field ("Plant Based" / "Contains Animal Product") uses it too.
- **`src/components/food/category-chips.tsx`:** a `showAll?: boolean` prop (default true). The details page hides "All".
- **`src/components/donate/photo-step.tsx`:**
  - `PhotoStepHandle` gains `chooseFromLibrary()`, which calls the existing `capturePhoto('library')` in `src/lib/photos.ts`. That function already shrinks the photo and strips EXIF data.
  - The donate flow doesn't call it, so donations stay camera-only.

### 5. Route `src/app/food-type/new.tsx` (new; a full screen with no tab bar)
A static route, so it takes priority over `food-type/[id].tsx`. It's one screen with internal steps, built from the same pieces as `donation/new.tsx`:
- **Header:** "← Back", the title "Request Food Type", and a `StepProgress` with 3 dashes.
- **Step 1, Photo:**
  - Shows `PhotoStep kind="food"` with the title "Photo of Item" and the helper "Take or choose a photo that shows what this food looks like. Everyone will see it on the Vote and Donation pages."
  - Before a photo is taken, the footer shows **Take Photo** (camera icon) plus a secondary **Choose from Gallery**.
  - After a photo is taken, it shows **Use This Photo** plus **Choose from Gallery**. Tapping the frame retakes.
- **Step 2, Details:**
  - **Food type name:** `TextField`, max 40 characters.
  - **Category:** `CategoryChips` with `showAll={false}`, inside `FormField`.
  - **Dietary:** `OptionToggle`.
  - **Donation standard:** a multiline `TextField` prefilled with `DEFAULT_DONATION_STANDARD`, max 200 characters.
  - The footer shows **Submit Request**, with a spinner while it saves. Errors appear only after the first press, like `stepErrors` in the donate flow.
  - Network or server errors show above the button.
- **Step 3, Confirmation** (after the type is created):
  - The title "Food Type Added", plus "Students can now vote for it, and donors can find it on the Donation tab."
  - A card in the style of `DonationCard`: the photo and name in the header, then Category, Dietary and Donation standard rows. It's read-only.
  - The buttons are **Home** (secondary, `router.replace('/')`) and **Add More** (clears the state and goes back to step 1).
  - Back is hidden on this step.
- **Back behaviour:** step 2 goes back to step 1, and step 1 leaves (`router.back()`, or `/donate` if there's no history).
- **Photos:** the photo lives in the local photo store (`savePhoto`). It is deleted when the user leaves without submitting, when they retake, and after a successful upload.
- On success, `refreshFoodCatalog()` runs.

### 6. Small edits
- `src/app/food-type/[id].tsx`: import `DIETARY_LABELS` from `src/lib/food-types.ts`.
- `src/components/donate/item-details-step.tsx`: `SealedToggle` uses `OptionToggle`.

### 7. Docs
- `#doc/claude-plans/custom-food-types.md`: this plan, with "Decided" notes.
- CLAUDE.md "Current phase": a line on custom food types, covering the Request bubble, `/food-type/new`, that it needs internet, and that the migration must land on `master` first.

## Verification
1. Run `npx tsc --noEmit` and `npx expo lint`. Only the existing `use-color-scheme.web.ts` error should appear.
2. Apply the migration on the dev database with `npx supabase db push`. **Ask the user first.**
3. Run `npm run build:web` + `npx serve dist`, then take headless Edge screenshots at 402×874 (the same setup as before) of:
   - the Donation and Vote tabs with the Request bubble
   - step 1 empty
   - step 2 with errors
   - the confirmation page, with a stubbed catalog and session
4. Manual check, online:
   - Request a type with a gallery photo. It appears under All and in search on the Donation tab, and on the Vote page with "No votes".
   - Its food type page shows the photo, Dietary and Donation Standard.
   - Add More starts empty.
   - Submitting the same name with different case shows "already exists".
   - Offline, Submit shows the internet message and keeps the entries.
