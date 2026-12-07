# Step-by-step donation flow (multi-item sittings)

## Context
Today donating is one long form ([donation-form.tsx](src/components/donate/donation-form.tsx)) with a title, a food type, 1–2 food photos, optional nutrition and ingredient photos, an expiry date and an optional barcode. The team is overhauling it into **five steps with a progress bar**. A donor can **add several items in one sitting**, review them all on one confirmation page and submit them together.

Layout references are in `#doc/assets/new-ui-examples/` (`donation-take-photo*.png`, `donation-item-details.png`). The user's prompt wins where it disagrees with the mockups. The mockups' bottom nav is a future variation, so the current tabs stay.

Decisions from the user:
- **Barcode dropped:** new donations have no barcode, so their donation page shows no PickNic Summary. That page already hides the summary when there's no barcode ([donation/[id].tsx:101](src/app/donation/[id].tsx#L101)).
- **Nutrition Facts and Ingredients photos are required.**
- **Camera only:** no gallery option on the photo steps.
- **Each confirmation card gets a Remove link.**

**No database change:** `submit_donation` already accepts 1 food photo, ≤1 nutrition photo, ≤1 ingredients photo and a null barcode. Each item is still its own draft, queue entry and donation row, so offline drafts and the upload queue keep working unchanged.

## The flow
Screen [src/app/donation/new.tsx](src/app/donation/new.tsx) (title "Donate Item", close ✕ keeps drafts):

| Step | Title / helper | Content | Done when |
|---|---|---|---|
| 1 | "What type of food are you donating?" | Search field, with a 3-column grid of food type tiles under it filtered by name. Tapping a tile selects it and moves on | food type chosen |
| 2 | "Photo of Item" / "Take a clear photo showing the full front of the packaging." | Dashed frame with corner brackets. Empty: camera icon, helper and **Take Photo**. Filled: the photo with a **Retake** chip | 1 food photo |
| 3 | "Photo of Nutrition Facts" | Same frame. Take Photo/Retake open the **guided camera** (quality-checked, web) | 1 nutrition photo |
| 4 | "Photo of Ingredients" | Same, guided camera | 1 ingredients photo |
| 5 | "Item Details" / "Tell us a bit more about the item you're donating." | A "Your donation" card (type thumb and name, as in the mockup), **Food item name** (title, 1–80 characters), **Best-before date** | title and date valid |

- **Progress bar:** 5 dashes under the header. Completed and current dashes are filled in the brand colour; the current one is wider, with a gradient where the platform supports it and solid brand colour otherwise; the rest are muted. No new dependency.
- **Footer buttons:**
  - Steps 1–4: **Back** and **Continue**.
  - Step 5: **Back**, **Continue** and **Add Another Item**.
  - Continue and Add Another Item check the current step and show an inline error if it's incomplete.
- **Back:**
  - Step 1 of the first item leaves the flow; drafts are kept.
  - Step 1 of a later, still-empty item discards it and returns to the previous item's step 5.
- **Add Another Item:** starts a new draft at step 1.
- **Continue on step 5** opens the **confirmation page**. Its Back returns to the last item's step 5.
- **Camera access:** the photo steps are camera only. If the guided camera can't open (permission refused, or native), its existing "Use phone camera" fallback is the way through.

## Confirmation page
Titled "Review your donation". It lists **every item in this sitting** as cards in a column. Each card has:
- A **full-width gallery row** of the three photos (item, nutrition, ingredients), each a third of the width. Tapping one opens that photo step in a **modal**, where Retake and Save update the item.
- **Food type**: tapping it opens step 1 in a modal.
- **Title** and **best-before date**, edited **inline** in the card.
- A **Remove** link with a confirmation. It's hidden when only one item is left.

**Confirm** checks every item. If any is incomplete, the page scrolls to that card and shows its error. Otherwise it queues each item (`enqueueDraft`, unchanged) and goes to Profile, where they show under Pending uploads, as today.

## Drafts and resuming
- Every item is a draft in the existing local drafts store, saved (debounced) on every change as today.
- New optional `createdAt` on `DonationDraft` keeps the items in the order they were added. It's optional so older drafts still load.
- **Removed 2026-12-07 (designer, after user tests):** there is no resume prompt any more. Opening the flow discards leftover drafts and starts over (a rejected upload reopened from Profile is kept). The original design follows.
- **Opening the flow with unfinished drafts:** "You have N unfinished items: Continue / Start over" (today's prompt, now counting items).
  - **Continue** resumes on the first incomplete step of the first incomplete item, or on the confirmation page if all items are complete.
  - The current step is worked out from the draft's contents, so nothing extra is stored.
- **A rejected upload reopened from Profile** (`draftId`) opens that one item on the confirmation page so it can be fixed.

## Entry points
- **Donate tab** ([src/app/(app)/donate.tsx](src/app/(app)/donate.tsx)): shows the same search-and-grid picker as step 1, replacing the category chips and rows. Tapping a type opens the flow at step 2 with that type set, so step 1 already shows as done.
- **Fridge feed "Donate food"**: opens the flow at step 1, unchanged.

## Files
**New** (in `src/components/donate/`)
- `step-progress.tsx`: the dashed progress bar (step count passed in).
- `food-type-picker.tsx`: search plus a 3-column grid. Used by the Donate tab, step 1 and the edit modal.
- `photo-step.tsx`: the frame, Take Photo/Retake and a required-photo error.
  - Food photos use `capturePhoto('camera')` ([src/lib/photos.ts](src/lib/photos.ts)).
  - Nutrition and ingredient photos use `GuidedCamera` and `requestMotionPermission` ([guided-camera.web.tsx](src/components/donate/guided-camera.web.tsx)), moved out of `photo-field.tsx`.
  - A replaced photo is deleted with `deletePhoto`.
- `item-details-step.tsx`: the "Your donation" card, a `TextField` ([src/components/ui/text-field.tsx](src/components/ui/text-field.tsx)) and `ExpiryDateField` (reused).
- `donation-review.tsx`: the confirmation cards, inline edits, Remove and Confirm.
- `edit-step-modal.tsx`: a full-screen modal wrapping step 1–4 content with Cancel/Save.

**Changed**
- [src/app/donation/new.tsx](src/app/donation/new.tsx): becomes the flow controller. It holds the sitting (an ordered list of drafts, the current item index and the step or `'review'`) and keeps the existing load / resume prompt / start-over / debounced-save logic.
- [src/app/(app)/donate.tsx](src/app/(app)/donate.tsx): uses `FoodTypePicker`.
- [src/lib/donations/validate.ts](src/lib/donations/validate.ts): replaced by per-step checks.
  - `validateStep(draft, step)` returns that step's error or null.
  - `firstIncompleteStep(draft)` returns 1–5, or null when complete.
  - Rules: food type (including the server's `foodType` rejection), exactly 1 food photo, 1 nutrition photo, 1 ingredients photo, title 1–80 characters, and a date of today or later in campus time (existing `isBeforeCampusToday`).
  - The barcode check is removed.
- [src/lib/donations/types.ts](src/lib/donations/types.ts): adds the optional `createdAt`, and comments `barcode` as legacy. Older drafts that still carry a barcode upload it as before; `buildPayload` is unchanged.
- [src/components/food/food-type-tile.tsx](src/components/food/food-type-tile.tsx): adds an optional `selected` prop (highlighted border and check). The Vote tab is unaffected.

**Deleted (no longer used)**
- `src/components/donate/donation-form.tsx`, `photo-field.tsx`, `food-type-select.tsx`, `barcode-field.tsx`
- `src/components/food/food-type-row.tsx`

**Kept**
- `barcode-scanner.tsx` and the ZXing setup stay for now. Removing them also means changing the build script and the offline cache, so that's a separate tidy-up, noted for later.
- `form-field.tsx` stays, because the donation page uses it.

**Docs**
- `#doc/claude-plans/donation-steps.md`: this plan.
- CLAUDE.md "Current phase": a line on the step flow and the dropped barcode.
- The Frontend Spec (§5) now differs from the app. Flag it to the team; I can't edit the PDF.

## Verification
1. `npx tsc --noEmit` (only the two existing CSS-module errors), `npx expo lint`, `npm run build:web`.
2. `npx expo start --web`:
   - The progress bar shows 5 dashes.
   - Search filters the grid.
   - Each step blocks Continue until it's done.
   - Back goes through the steps in order.
3. Add 3 items with Add Another Item, then Continue:
   - The review page shows all three cards, each with 3 photos, the type, title and date.
   - Edit a photo and the type through the modal, and edit the title and date inline.
   - Remove one item, then Confirm. The two remaining items appear in Profile's Pending uploads and then in the feed.
4. Close mid-flow and reopen: the resume prompt counts the items, and Continue lands on the right step.
5. `npm run build:web` + `npx serve dist`, offline: the whole flow and Confirm work, and the uploads sync when back online.
6. On a phone over HTTPS: steps 3–4 use the quality-locked guided camera, and step 2 uses the phone camera.
