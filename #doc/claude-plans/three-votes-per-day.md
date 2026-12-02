# Three votes per day (reviewed against `#doc/assets/new-vote-ui/`)

## Context
Today each student gets one vote per campus day. The limit and today's pick live on `profiles` (`last_voted_on`, `last_voted_food_type_id`), because a donation **deletes** its food type's vote rows, so the rows can't be counted. The team wants **3 votes a day**, with the `votes` table as the single source of truth. New mockups are in `#doc/assets/new-vote-ui/` (Voting, Voting-1…5, Item detail page, Item detail page-1).

Decisions:
- The 3 votes go to **3 different food types** each day.
- A vote whose item is donated **stays spent**; there's no refund.
- A donation **marks** its votes cleared instead of deleting them.
- **Vote dots as drawn:** filled = votes used, under the label "Votes left".
- The Vote page gets the **picknic wordmark header**.
- **"My Picks" is not built yet.** See *Later* below.

Constraints:
- Migrations are non-destructive and land on `master` first. The profile columns are kept but unused.
- Voting needs internet.
- The [existing earlier plan](%23doc/claude-plans/three-votes-per-day.md) is replaced by this one.

## Database: `supabase/migrations/20261203120000_three_votes_per_day.sql`
1. `alter table public.votes add column cleared_at timestamptz;` (null means active)
2. `create index votes_user_day_idx on public.votes (user_id, voted_on);`
3. `create unique index votes_one_per_type_per_day on public.votes (user_id, food_type_id, voted_on);`
4. **`cast_vote`**, rewritten:
   - Lock with `select 1 from profiles where id = v_uid for update`.
   - Count today's rows, cleared or not. 3 or more raises hint `no_votes_left`.
   - A same-type row today raises hint `already_voted_for_type`.
   - A missing type, **or a hidden one** (`food_type.hidden`, from `20261203100000`), raises `food_type_missing`.
   - Then insert. `v_daily_votes int := 3`. It no longer writes `last_voted_*`.
5. **`food_type_vote_counts()`**: add `where cleared_at is null`.
6. **`clear_votes_on_donation()`** (re-created from the `20261202120000` version): `update votes set cleared_at = now() where food_type_id = … and cleared_at is null returning user_id` replaces the delete. The voter notification is unchanged.

## Client logic
- **[src/lib/votes.ts](src/lib/votes.ts)**
  - `DAILY_VOTES = 3`.
  - `TodayVote = { date; foodTypeIds: string[] }`.
  - `fetchTodayVote` reads today's own `votes` rows (the existing read-own access rule and grant cover this).
  - Helpers `votesLeft` and `hasVotedFor`.
  - Messages for `no_votes_left` and `already_voted_for_type`.
- **[src/hooks/use-today-vote.ts](src/hooks/use-today-vote.ts)**
  - A saved copy in the old shape counts as no saved copy.
  - `setVoted` appends to the list.
  - It exposes `left`.
- **Every use of `vote.foodTypeId` / `!!vote`** changes to the list or `left`: Vote, food type page, Home mascot. Countdowns run only when `left === 0`.

## UI, following the mockups
- **Vote page header** ([src/app/(app)/vote.tsx](src/app/(app)/vote.tsx), Voting.png):
  - The picknic wordmark (`assets/images/ui/picknic-logo-text.png`) replaces `ScreenHeader`, so the title becomes a heading below it.
  - "What should go in the fridge next?" as a bold heading.
  - "Top your pick. You get 3 votes a day." (the mockup's "3 vote" is fixed to "3 votes").
  - A **"Votes left ○○○"** row of 3 teal dots, filled = used.
  - No My Picks button for now.
- **Tiles:**
  - Each of today's picks gets the existing yellow check badge.
  - Tiles are **not** dimmed while votes remain (Voting-3).
  - After the 3rd vote, every non-pick gets the existing dim wash (Voting-2). That keeps the current cream wash, because RN has no reliable greyscale on iOS.
- **Food type page** ([src/app/food-type/[id].tsx](src/app/food-type/[id].tsx), Item detail page.png):
  - **Vote for this item**, plus a new outlined **Close** button that goes back.
  - Disabled states: "You voted for this today" and "No votes left · Next vote in …".
- **Confirm dialog** ([confirm-dialog.tsx](src/components/vote/confirm-dialog.tsx) props, Item detail page-1.png):
  - Title "Use 1 of your 3 daily votes?"
  - Body "You are voting for **COTTAGE CHEESE**. Once confirmed, this vote is locked in until tomorrow." (the name in bold caps)
  - An orange line "(2 votes remaining after this)", or "(this is your last vote today)" for the 3rd vote.
  - Cancel / Confirm.
- **After a 1st or 2nd vote** (Voting-5): a light modal, "Vote confirmed! You have **2 votes left** today." with the count in orange and the big mascot (the existing `mascot-happy.png`). It closes on tap or after about 2 s. New `src/components/vote/vote-confirmed-toast.tsx`.
- **After the 3rd vote** (Voting-1): [vote-counted-modal.tsx](src/components/vote/vote-counted-modal.tsx) is reworked to:
  - "ALL 3 PICKS LOCKED!"
  - "Your votes have been saved." (the mockup's "has" is fixed)
  - Today's 3 pick photos in a row
  - "You can vote again in" with the existing `CountdownBoxes`
  - The button keeps today's behaviour (close, with picks shown first), renamed "View my picks".
- **Home mascot:** "You have N votes today!" or "Next vote in …".
- **Orange accent:** reuse a theme token if one exists, otherwise add `accentOrange` to `theme.ts`.

## Later (from the mockups, not in this plan)
- **My Picks** button/page: the user said to note it for now.
- **Item details:** Pack Size and the "Calories" bubble on the food type page; these need new data.
- **Microphone (voice) search.**
- **Notifications inbox:** Voting-4 shows All / Fridge Stock / Votes and "Your pick was stocked!".
- Mockup chip names "Frozen" and "Beverages" differ from the categories "Frozen Foods" and "Drinks & Beverages". Rename the categories if wanted.

## Docs
- Overwrite [#doc/claude-plans/three-votes-per-day.md](%23doc/claude-plans/three-votes-per-day.md) with this plan.
- CLAUDE.md voting bullet: 3 votes a day, `cleared_at`, the profile columns unused, master-first, and the *Later* list.
- The App Context and DB design PDFs say one daily vote; flag that to the team.

## Verification
1. `npx tsc --noEmit`, `npx expo lint`, `npm run build:web`.
2. Database, after `db push`:
   - Votes for A, B and C work. A 4th vote fails with `no_votes_left`. A second vote for A fails with `already_voted_for_type`.
   - Donating A marks its rows `cleared_at`, its count drops to 0, the user still has 0 votes left, and the voter notification is still sent.
3. App:
   - The dots go 0, 1, 2, then 3 filled.
   - The toast shows after votes 1 and 2. The lock modal shows after vote 3, with 3 photos and the countdown.
   - Badges are on all picks. Tiles dim only after the 3rd vote.
   - The food type page button states and Close work.
   - The confirm dialog wording is right.
   - Home's mascot text changes.
   - Everything resets after campus midnight.
