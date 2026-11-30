# UI overhaul, Step 3: the donation flow

## Where things stand (read first)
- **Branch:** `ui-remake`. Step 1 (onboarding, Home, shared UI) and Step 2 (Vote page and voting) are done. Their plans are `#doc/claude-plans/ui-overhaul-step-1.md` and `#doc/claude-plans/ui-overhaul-step-2-voting.md`. CLAUDE.md "Current phase" summarises both.
- **Shared UI already built, to reuse:**
  - `src/constants/theme.ts`: palette tokens (`primary` teal `#61B9B0`, `primaryText` `#2F7D75` for teal text, `accent` yellow `#F3C14E`, `navActive` navy, `inputFill`), Poppins `BrandFonts`, `NavBumpOverhang`.
  - `src/components/brand/`: `Wordmark`, `Mascot`, `FloatingMascot` with `MASCOT_CLEARANCE`.
  - `src/components/ui/`: `Button` (teal; `secondary` is a teal outline), `TextField` (pill), `SearchField` (teal pill), `Chip`.
  - `ScreenHeader`, `TabScreen`, `FoodTypeTile` (props `selected`, `voted`, `dimmed`), `CategoryChips`, `ConfirmDialog` (`src/components/vote/`).
- **Voting data:** RPC `food_type_vote_counts()` returns `(food_type_id, votes)`, meaning votes since that type's last donation. It's defined in `supabase/migrations/20261129180000_voting.sql`. No client wrapper exists yet.
- **The donate flow today:** `src/app/donation/new.tsx` is the controller. It's opened as a **modal** (`_layout.tsx`: `presentation: 'modal'`) and has **5 steps**: 1 food type, 2 item photo, 3 Nutrition Facts photo, 4 ingredients photo, 5 title and best-before date. After that come "Add Another Item" and one review page per sitting.
  - Step definitions: `src/lib/donations/steps.ts` (`Step = 1|2|3|4|5`, `PHOTO_STEP_KIND`, `STEP_COPY`, `withPhoto`, `photoOf`, `isEmptyDraft`).
  - Validation: `src/lib/donations/validate.ts` (`STEP_FIELDS`, `validateDraft`, `stepErrors`, `firstIncompleteStep`).
  - Components (`src/components/donate/`): `photo-step.tsx`, `item-details-step.tsx` (`ItemDetailsFields`, `FoodTypeSummary`), `step-progress.tsx`, `donation-review.tsx`, `edit-step-modal.tsx`, `food-type-picker.tsx`.
  - Guided camera for label photos (web): `guided-camera.web.tsx`, with the on-device label check (`src/lib/label-check.ts`, `label-classifier.web.ts`). This logic is unchanged in Step 3.
  - Offline drafts and the upload queue (`src/lib/donations/upload-queue.ts`, `local-db*.ts`) are unchanged. **No database or payload change** is needed: `submit_donation` already accepts 1 food, 1 nutrition and 1 ingredients photo.
- **Entry points:**
  - The Donation tab (`src/app/(app)/donate.tsx`) uses `FoodTypePicker` and opens the flow with `foodTypeId`, starting at the item photo.
  - The Fridge Feed (`src/app/feed.tsx`) has "Donate food" buttons that open the flow at step 1.
  - Profile's pending uploads open a rejected item with `draftId` on the review page.

## Sources
- `#doc/assets/new-ui-examples/donation/notes.txt`
- Mockups in the same folder:
  - `donation-page.png`: Donation tab with Student Picks and Students Also Voted For
  - `donation-student-also-voted-for.png`: the "View more" page
  - `donation-take-photo.png` and `donation-take-photo-photo-confirm.png`: the item photo, before and after
  - `donation-photo-of-nutritions.png`: both label photos on one step
  - `donation-item-details.png`
- Assets in `#doc/assets/new-ui/` (already copied into `assets/images/ui/`): `donate-camera.svg`, `donate-photo-frame.svg`.
- Reference screen: 402 × 874.

## Decided (from the notes)
- **Donation tab:**
  - Header: "Donation", then "What should go in the fridge next?", then "See what students are requesting most, or share any sealed item you have." Search, category chips.
  - **Student Picks:** the **top 6 food types by vote count**, each tile with a yellow "N votes" badge.
  - **Students Also Voted For:** the **next 3** by vote count (excluding the top 6), with **"View more →"** opening a page of **all voted types**.
  - Tapping a food type starts the flow **at the item photo**, with the food type filled in (it shows on Item Details).
- **Flow, 3 progress dashes:**
  1. **Photo of Item**
  2. **Nutrition Label + Ingredients List** on one screen, two frames
  3. **Item Details**
  - Then the review page, as today.
- **The whole photo frame is the button.** There's no separate "Take Photo" button. Once a photo exists, a yellow **Retake** chip appears in the frame's top-right corner (`donation-take-photo-photo-confirm.png`), and step 1's footer button reads **"Use This Photo"** (it acts as Continue).
- **Item Details:**
  - Food item name, Best-before date, and **"Is the item sealed?" No / Yes**.
  - The sealed question is a confirmation. **Choosing No blocks Continue.**
  - A best-before date that has already passed blocks Continue; this already exists in `validateDraft`.
  - **"+ Share Another Item"** is a dashed teal button that replaces "Add Another Item".
- **Left out for now:** item quantity ("How many items?" in the mockup), the "Request / Don't see an item listed?" card, and the mic icon in search.
- **Progress bar:** completed dashes are teal, the current one is wider with the Figma gradient `linear-gradient(90deg, #61B9B0 0%, #FAC750 209.04%)`, and upcoming ones are light teal. Try `experimental_backgroundImage` (RN 0.76+), with solid teal where it isn't supported.
- `donation-page.png` shows the nav with **Vote** active; that's a designer error, and the Donation tab is the active one.

## Decided with the user (answers to the open questions)
1. **Nav:** the step screens stay a full-screen page without the tab bar, with the mockup header ("‹ Back", centred "Donate Item"). The Donation tab itself keeps the nav.
2. **Donation tab while searching or filtering:** a plain A–Z grid of every matching type, without badges. With no votes at all it shows an "All food types" A–Z grid.
3. **View more:** shows "N votes" badges.
4. **Fridge Feed "Donate food":** goes to the Donation tab.

## As built (differences from the plan below)
- The progress gradient uses `expo-linear-gradient` (`#61B9B0` → `#AAC082`, which is where the Figma gradient sits at the dash's end), because react-native-web ignores `experimental_backgroundImage`.
- The step 2 label sections are a shared `label-photos-step.tsx`, used by the flow and the review page's edit modal. `food-type-grid.tsx` is a shared 3-column grid for the Donation tab and View more. `byVotes` lives in `src/lib/votes.ts`.
- `FormField` labels and both date fields (web and native) now match `TextField` (medium grey label, light-teal pill), so every form reads alike. The review page's footer Back button went, because the header has Back. New palette token `primarySoft` (`#E3F7F5`).

- **Later change (Student Choice chip):** the Donation tab's chips are now **Student Choice** (the vote sections), **All** (every type A–Z) and the categories. Student Choice is the default; if nobody has voted, the tab opens on All, and Student Choice shows "Nobody has voted yet, check back later." Every tile on the tab shows its votes, with a grey **"No votes"** badge for types without any. Search still lists every matching type A–Z. `useVoteCounts` returns `{ counts, loaded }`, so the default waits until the counts are known.

- **Later change (new review and success page):** the review is now the 4th progress dash and uses `donation-card.tsx`. The header shows "Your donation" and the food type, with the item photo. The rows are Category (Edit → type picker), Title (read-only), Best before (Edit → `date-edit-modal.tsx`) and Package (read-only). The photo gallery stays, with its retake popup. A safety checkbox must be ticked before "Share donation". After sharing, the donor goes to `/donation/success` ("Donation Submitted": `map-placeholder.png` with the mascot "Location: Community Office" bubble, read-only cards, then **Home** or **Donate more**, which leads to the Donation tab). Deferred: the header gradient and the quantity row.

- **Later change (designer feedback):** "+ Share Another Item" now adds another package of the **same food type** and starts at Photo of Item, with no type picker. A different type is chosen with **Donate more** on Donation Submitted. Step 1's footer button reads **Take Photo** (camera icon; it opens the camera, like tapping the frame) until a photo exists, then **Use This Photo** (same as Continue). `isEmptyDraft` ignores the food type, so Back from an untouched extra item still drops it.

## Plan

### Data
- `src/lib/votes.ts`: add `fetchVoteCounts(): Promise<Record<string, number> | null>`, which calls `food_type_vote_counts`.
- New `src/hooks/use-vote-counts.ts`: cache-first through `getKV`/`setKV` (`voteCounts`), refreshed on focus, the same pattern as `use-food-catalog.ts`. The tab then works offline with the last counts.
- `DonationDraft` (`src/lib/donations/types.ts`): add optional `sealed?: boolean`. It's local only and **not** sent in the payload (`payload.ts` is unchanged). Drafts saved without it simply ask again on Item Details.

### Steps and validation
- `steps.ts`:
  - `Step = 1 | 2 | 3` (1 item photo, 2 label photos, 3 details). Update `STEP_COPY` with the mockup copy:
    - Step 1 "Photo of Item": "Capture the front of your sealed item so we can verify package quality for everyone's safety."
    - Step 2 sections: "Nutrition Label" ("Capture the full Nutrition Facts label clearly—make sure the text isn't blurry or cut off.") and "Ingredients List" ("Snap a close-up of the full ingredients list so students with food allergies can check every detail safely.").
    - Step 3 "Item Details": "Tell us a bit more about the item you're donating."
  - Replace `PHOTO_STEP_KIND` with a step-to-kinds map: `1: ['food']`, `2: ['nutrition_label', 'ingredients']`.
- `validate.ts`:
  - `STEP_FIELDS`: `1: ['foodPhoto']`, `2: ['nutritionPhoto', 'ingredientsPhoto']`, `3: ['itemName', 'expiresOn', 'sealed']`.
  - Add `sealed` to `FieldKey`, with the error "Only sealed, unopened items can be donated."
  - `foodType` is still checked in `validateDraft`, for Confirm on the review page, but belongs to no step.
- **Food type missing:** this can happen with an old draft, a draft opened from the Feed, or a server `food_type_missing` rejection. `resumePosition` and Confirm then open the existing food type edit modal (`edit-step-modal.tsx`, food type mode) instead of a step. `firstIncompleteStep` returns a separate `'foodType'` marker for this case.

### Screens and components
- **`src/app/(app)/donate.tsx`, rebuilt:**
  - Header text as decided, then `SearchField` and `CategoryChips`.
  - The vote sections, using `FoodTypeTile` with a new **`votes?: number`** prop: a yellow pill reading "N votes" in the top-right corner (`accent` background, navy text).
  - Tapping a type: `router.push({ pathname: '/donation/new', params: { foodTypeId } })`, as today.
  - `FloatingMascot` with no bubble, and `MASCOT_CLEARANCE` as the bottom padding.
- **New `src/app/donate/voted.tsx`**, the "View more" page: a stack screen registered in `_layout.tsx`'s signed-in group, with a back header like `src/app/feed.tsx`. It shows all voted types sorted by votes.
- **`donation/new.tsx`:**
  - 3 steps.
  - Header: "‹ Back" on the left and the centred title "Donate Item". The close ✕ goes, because Back on step 1 of the first item leaves the flow and keeps drafts, as today.
  - Footer: the single primary button "Continue" ("Use This Photo" on step 1 once a photo exists). On step 3 the dashed "+ Share Another Item" sits above Continue. The separate Back button goes, because the header has Back.
  - `startFresh` begins at step 1. Without `foodTypeId`, the food type modal opens first.
- **`photo-step.tsx`:**
  - Remove the "Take Photo" button.
  - The frame is the pressable, with the dashed teal border, corner brackets and the `donate-camera.svg` icon.
  - The Retake chip becomes yellow (`accent`) with dark text.
  - A **compact** variant (height around 180, light teal fill, "Take a clear photo") for step 2, which renders two `PhotoStep`s with section titles.
  - Keep the guided camera, the label check and the phone-camera fallback as they are.
- **`item-details-step.tsx`:**
  - Add the sealed No / Yes segmented toggle (Yes selected uses the dark fill from the mockup; otherwise outlined) plus its error.
  - The "Your donation" card (`FoodTypeSummary`) stays.
  - The review page's inline fields (`ItemDetailsFields`) also show the sealed toggle.
- **`step-progress.tsx`:** 3 dashes with the gradient current dash, light-teal upcoming dashes and teal completed dashes.
- **`edit-step-modal.tsx`:** steps become food type, item photo and label photos (both frames).
- **`donation-review.tsx`:** restyle to the tokens (it mostly inherits them). The gallery taps open the matching new steps.
- **`src/app/feed.tsx`:** "Donate food" goes to the Donation tab (pending question 4).

### Docs
- Update this plan with the answers to the questions above.
- CLAUDE.md: mark Step 3 done in the overhaul bullet, and update the `v3` flow description ("5-step donate flow" becomes the 3-step flow, with food type picked on the Donation tab).
- Flag to the team: the Frontend Spec (§5) differs again.

## Verification
1. Run `npx tsc --noEmit` and `npx expo lint`. The only lint error should be the one already in `src/hooks/use-color-scheme.web.ts`.
2. Run `npm run build:web` and `npx serve dist -s`, then check at 402 × 874:
   - The Donation tab shows Student Picks (6, with vote badges) and Also Voted (3) with View more, which opens all voted types. Search and chips switch to the A–Z grid.
   - Tapping a type runs: Photo of Item (frame tap leads to a photo, the Retake chip and "Use This Photo"), then both label frames (guided camera and label check still work), then Item Details (sealed No blocks; a past date blocks), then "+ Share Another Item" or Continue, then the review page, then Confirm, then Pending uploads on Profile.
   - The progress bar shows the gradient on the current dash.
   - Offline: drafts save, Confirm queues, and the Donation tab shows the cached counts.
3. Headless screenshots work with Edge's DevTools protocol (`msedge --headless=new --remote-debugging-port`, Node 22's built-in `WebSocket`). Seed `localStorage` with a session (blocking `*/auth/v1/*` and `*/rest/v1/*`) and the IndexedDB `picnic` → `kv` store with `catalog`, `voteCounts` and so on.
   - In Git Bash, set `MSYS_NO_PATHCONV=1`, or arguments starting with `/` are rewritten into Windows paths.
   - Use a fresh browser profile after each build, because the service worker serves the old build.
4. Dev report per CLAUDE.md: list the changed files with links and a one-line reason for each.
