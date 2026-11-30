# UI overhaul, Step 2: the Vote page and voting

## Context
Step 1 (onboarding, Home, shared UI) is done on `ui-remake`. Step 2 adds **voting**: one vote per day for the food students want stocked. Today the Vote tab only browses food types, and the database has no votes; it has only `profiles.last_voted_on` and a "deferred" note in `submit_donation`.

Sources:
- `#doc/assets/new-ui-examples/voting/notes.txt` and the mockups `vote-page`, `vote-food-type-detail`, `vote-confirm`, `vote-post-confirm` and `vote-voted`.
- App Context ("Voting System").
- DB design §2 (`last_voted_on` changes only through `cast_vote`) and §5 (a donation resets its type's votes).

Decided:
- **One row per vote** in a new `votes` table. **When a food type receives a donation, its vote rows are deleted.** The user wants this to happen "after users are notified". Vote notifications aren't built yet, so for now the delete runs straight away, and the code comment marks where the notification must run first.
- Because those rows disappear, **the one-vote-per-day limit can't depend on them**. It uses `profiles.last_voted_on`, the campus day, as DB design §2 intended. A new `profiles.last_voted_food_type_id` keeps today's pick, so the "voted" state still shows after the item is donated.
- "A day" means the **campus calendar day** (America/Vancouver). The countdown runs to the next campus midnight, and "after today the UI shifts back to the pre-voting stage" (notes).
- The detail page shows **Dietary** and **Donation Standard** only. The mockup's Pack Size and Calories are left out.
- **Vote counts aren't shown** on the Vote page (notes). A counts function is added now for Step 3's donation page ("Student Picks").
- Voting needs internet. CLAUDE.md requires only donating to work offline. The Vote page still browses offline from the cached catalog.
- Out of scope: the mockup's "Request an item" card (left out, per the donation notes), custom food types, vote notifications, and the mic icon in the search field.

## 1. Migration `supabase/migrations/<timestamp>_voting.sql`
This migration is non-destructive and lands on `master` first, as CLAUDE.md requires. Its table gets grants plus RLS.
- **`food_type` columns:**
  - `dietary text check (dietary in ('plant_based', 'contains_animal_product'))`. It's nullable, so custom types can leave it empty.
  - `donation_standard text not null default 'Unopened, sealed and before the best-before date'`.
  - Values for the 22 seeded types, matched by name:
    - **Contains animal product:** all Raw Meat & Poultry (including Egg), Fish & Seafood and Dairy, plus Protein Bars (usually whey or milk) and both Instant Meals (often meat or egg flavouring). For the last three I chose the safer label for vegans.
    - **Plant based:** Dried Fruits, Mixed Nuts, Oat Milk, Coconut Milk, Orange Juice.
    - **Donation standard:** "Unopened, sealed, kept refrigerated, before the best-before date" for meat, fish, egg, dairy and orange juice. The default for everything else.
- **`profiles.last_voted_food_type_id uuid references food_type(id) on delete set null`.** Users can't update it, the same as `last_voted_on`. The existing column-level update grant covers only `nickname`.
- **`votes` table:**
  - Columns: `id uuid pk default gen_random_uuid()`, `user_id → profiles(id) on delete cascade`, `food_type_id → food_type(id) on delete cascade`, `voted_on date not null` (campus day), `created_at timestamptz default now()`.
  - Indexes on `food_type_id` and `user_id`.
  - RLS: users `select` their own rows, and nothing else from the app. `grant select on public.votes to authenticated`.
- **`cast_vote(p_food_type_id uuid) returns void`**: `security definer`, `set search_path = ''`, in the same style as `submit_donation`.
  1. Compute `v_today := (now() at time zone 'America/Vancouver')::date`.
  2. Lock the caller's profile with `select … for update`, so two quick taps can't both vote.
  3. If `last_voted_on = v_today`, raise "You've already voted today." with hint `already_voted`.
  4. If the food type doesn't exist, raise with hint `food_type_missing`.
  5. Insert into `votes`, then update the profile's `last_voted_on` and `last_voted_food_type_id`.
  - `grant execute … to authenticated`.
- **`food_type_vote_counts() returns table (food_type_id uuid, votes int)`**: `security definer`, `stable`. It returns `count(*)` grouped by type, so it reveals no voter identities. It's for Step 3. `grant execute … to authenticated`.
- **Trigger `donations_clear_votes`:** after insert on `donations`, delete from `votes` where `food_type_id = new.food_type_id`.
  - Comment: "When voter notifications are built, notify first (they need these rows), then clear."
  - This also fulfils DB design §5 ("a donation resets its food type's vote count"). The `submit_donation` "Deferred" comment stays accurate, so `submit_donation` isn't rewritten.

## 2. Client data
- [src/hooks/use-food-catalog.ts](src/hooks/use-food-catalog.ts): select `dietary, donation_standard`, and add them to `FoodType` as optional (older cached catalogs don't have them). Remove the "switch to vote order" note, because the notes say to sort by name.
- New **`src/lib/votes.ts`**:
  - `fetchTodayVote(userId)` reads the user's own profile `last_voted_on` and `last_voted_food_type_id`, and returns `{ foodTypeId }` only if `last_voted_on` is today in campus time.
  - `castVote(foodTypeId)` calls the RPC and maps errors to messages: `already_voted`, `food_type_missing`, and offline ("You're offline. Connect to the internet to vote.").
- New **`src/hooks/use-today-vote.ts`**:
  - Cache-first via `getKV`/`setKV` under the key `todayVote:<userId>`, keyed per user for shared phones. A cached value counts only if its date is today in campus time.
  - Refreshes on focus.
  - Returns `{ vote, setVoted, refresh }`. A successful `castVote` calls `setVoted`, so the UI updates without a refetch.
- [src/lib/campus-date.ts](src/lib/campus-date.ts): add `msUntilCampusMidnight()`, computed from Vancouver's wall-clock time. On the two daylight-saving change days it can be off by an hour, which the comment notes.
- New **`src/hooks/use-countdown.ts`**: re-renders each second and returns `{ hours, minutes, seconds }` until campus midnight. When it reaches zero it calls `refresh`, so the UI flips back to "not voted".

## 3. Screens
- **Vote page** ([src/app/(app)/vote.tsx](src/app/(app)/vote.tsx), matching `vote-page.png` and `vote-voted.png`):
  - `ScreenHeader`: "What should go in the fridge next?", "Top your pick. You get one vote a day."
  - A **search** pill field that filters by name, then the category chips, then a 3-column grid **sorted by name**.
  - Tapping a tile goes to `/food-type/[id]`.
  - **When the user has voted today:** today's pick moves **first** with a yellow check badge, and the other tiles are dimmed with a light cream overlay at about 55%. The mockup shows them in greyscale, but React Native has no reliable greyscale filter on iOS, so this approximates it.
  - The fixed `FloatingMascot` stays, with no bubble.
  - The **"Vote counted" modal** (`vote-post-confirm.png`) opens when the page is reached with the `voted=<id>` route parameter:
    - It shows the food photo with a check badge, "Vote counted", the type name, "You can vote again in", HH : MM : SS in yellow boxes (`accent`), and **See my pick**.
    - See my pick closes the modal, clears the parameter and scrolls the grid to the top.
- **New food type detail page** `src/app/food-type/[id].tsx`. It's a stack screen in the signed-in group in `_layout.tsx` and matches `vote-food-type-detail.png`:
  - The type's photo fills roughly the top 40% of the screen, with a round back button.
  - A cream sheet with rounded top corners holds:
    - the name
    - "Details:" rows: **Dietary** ("Plant Based" or "Contains Animal Product"; the row is hidden if empty) and **Donation Standard**
    - the **Vote for this item** button
  - **Button states:**
    - not voted: enabled
    - voted for this type today: disabled, "Your pick today"
    - voted for another type: disabled, "You've voted today", with "Next vote in HH:MM:SS" under it
    - offline errors show inline
  - **Confirm dialog** (`vote-confirm.png`): "Vote for {name}?", then "You get one vote per day. Your vote clears when someone donates this item.", then **Cancel** and **Confirm**. Confirm calls `castVote`. On success it calls `setVoted`, then `router.navigate({ pathname: '/vote', params: { voted: id } })`.
- **Shared component** `src/components/food/food-type-tile.tsx`: add optional `voted` (yellow check badge, as in `vote-voted.png`) and `dimmed` props. The existing `selected` prop used by the donate flow stays.
- **New** `src/components/vote/countdown-boxes.tsx` (the HH : MM : SS boxes) and `src/components/vote/confirm-dialog.tsx` (a small modal card, reusable in Step 3).
- **Home** ([src/app/(app)/index.tsx](src/app/(app)/index.tsx)): the floating mascot's bubble becomes "You have a vote today!" before voting and "Next vote in HH:MM:SS" after, replacing Step 1's placeholder. The mockup reads "Your voting starts in 24:00:00".

## 4. Docs
- `#doc/claude-plans/ui-overhaul-step-2-voting.md`: this plan.
- CLAUDE.md: mark Step 2 done in the overhaul line, and replace "The voting board and vote notifications come later; the voting design isn't settled yet" with a line on the voting rules. Note that the migration must land on `master` first, and that vote notifications must run before the delete trigger clears the rows.
- Flag to the team: the DB design PDF should add the `votes` table, `last_voted_food_type_id` and the delete-on-donation rule.

## Verification
1. Run `npx tsc --noEmit` and `npx expo lint`. The only lint error should be the one already in `use-color-scheme.web.ts`.
2. Apply the migration (`npx supabase db push`, run by the user), then in the SQL editor or the app:
   - `cast_vote` works once a day. A second call raises `already_voted`.
   - A row appears in `votes`, and the profile's `last_voted_on` and `last_voted_food_type_id` are set.
   - Donating that type deletes its vote rows, but the user still can't vote again that day, and their pick still shows.
   - `food_type_vote_counts()` returns the counts.
   - An app user can't select other people's votes.
3. In `npx expo start --web` (or a build plus `serve`), at 402 × 874:
   - Search and the chips filter the grid, which is sorted by name.
   - Tapping a tile opens the detail page with Dietary and Donation Standard.
   - Vote leads to the confirm dialog, then to Vote with the "Vote counted" modal and a running countdown.
   - See my pick shows the pick first with a badge and the others dimmed.
   - Reopening the detail page shows the disabled state, and Home's bubble shows the countdown.
4. Offline, voting shows the offline message, and the Vote page still lists the cached types with today's pick.
5. After campus midnight (or after setting `last_voted_on` to yesterday in SQL), the UI returns to the pre-voting state.
