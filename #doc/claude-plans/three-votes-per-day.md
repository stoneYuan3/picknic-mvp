# Three votes per day, counted from the `votes` table

## Context
Today each student gets one vote per campus day. The limit and today's pick live on `profiles` (`last_voted_on`, `last_voted_food_type_id`), because a donation **deletes** its food type's vote rows, so the rows can't be counted.

The user wants **3 votes per day** and the `votes` table as the single source of truth. Decisions:
- The 3 votes must go to **3 different food types** each day.
- A vote whose item is donated **stays spent**; there's no refund.

To make that work, a donation **marks** its votes as cleared instead of deleting them.

Constraints: migrations stay non-destructive and land on `master` first. The profile columns are **kept but no longer used**, because other branches still read them. Voting still needs internet.

## Database: new migration `supabase/migrations/20261203120000_three_votes_per_day.sql`
1. `alter table public.votes add column cleared_at timestamptz;` (null means the vote is still active)
2. `create index votes_user_day_idx on public.votes (user_id, voted_on);`
3. `create unique index votes_one_per_type_per_day on public.votes (user_id, food_type_id, voted_on);` Existing data can't break this, since it has at most one vote per day.
4. **`cast_vote(p_food_type_id)`**, rewritten:
   - Lock with `select 1 from public.profiles where id = v_uid for update`, which serialises quick double taps.
   - `count(*) from votes where user_id = v_uid and voted_on = v_today`, cleared or not. If it's 3 or more, raise "You've used all 3 votes today." with hint `no_votes_left`.
   - If there's already a row for this type today, raise hint `already_voted_for_type`.
   - Keep the `food_type_missing` check, then insert the row.
   - It no longer writes `last_voted_*`.
   - A new constant `v_daily_votes int := 3` is the single place to change the limit on the server.
5. **`food_type_vote_counts()`**: add `where v.cleared_at is null`.
6. **`clear_votes_on_donation()`** (re-created from the `20261202120000` version): replace the `delete … returning user_id` with `update public.votes set cleared_at = now() where food_type_id = new.food_type_id and cleared_at is null returning user_id`. The rest (voter ids, the `notify-donation` request) is unchanged.
7. A new read-only RPC isn't needed: the client reads its own rows through the existing "Users read own votes" access rule and `grant select`.

Optional and not in scope: have the nightly cleanup job prune cleared rows older than 30 days. The table stays tiny either way.

## Client
- **[src/lib/votes.ts](src/lib/votes.ts)**
  - `export const DAILY_VOTES = 3` (must match `v_daily_votes`).
  - `TodayVote` becomes `{ date: string; foodTypeIds: string[] }`.
  - `fetchTodayVote(userId)` changes to `supabase.from('votes').select('food_type_id').eq('user_id', userId).eq('voted_on', campusToday())`, returning `undefined` on error, as today.
  - Helpers `votesLeft(vote)` and `hasVotedFor(vote, id)`.
  - `castVote` gets messages for `no_votes_left` ("You've used all 3 votes today. Come back tomorrow!") and `already_voted_for_type` ("You've already voted for this today."). The old `already_voted` hint keeps its message in case an older server is hit.
  - The header comment is updated.
- **[src/hooks/use-today-vote.ts](src/hooks/use-today-vote.ts)**
  - The same cache-then-server load. A cached value in the old shape (`foodTypeId`) is treated as having no cache.
  - `setVoted(id)` **appends** to `foodTypeIds` instead of replacing.
  - It exposes `left`.
- **[src/app/(app)/vote.tsx](src/app/(app)/vote.tsx)**
  - The pick badge goes on every type in `foodTypeIds`. Today's picks sort first.
  - The other tiles dim only when `left === 0`.
  - The countdown runs only when `left === 0`.
  - The header subtitle reads "You get 3 votes a day", with a "2 votes left today" line.
- **[src/app/food-type/[id].tsx](src/app/food-type/[id].tsx)**, button states:
  - "Vote for this item (2 left)"
  - "You voted for this today" (disabled)
  - "No votes left · Next vote in …" (disabled)
  - The confirmation dialog message becomes "You get 3 votes a day, each for a different item. A vote clears when someone donates the item."
- **[src/components/vote/vote-counted-modal.tsx](src/components/vote/vote-counted-modal.tsx)**: shows "N votes left today" while any remain, and the countdown once all are used. It gets a new `left` prop.
- **[src/app/(app)/index.tsx](src/app/(app)/index.tsx)**: the Home mascot says "You have N votes today!" or "Next vote in …". The countdown is active only when `left === 0`.
- **Other places that use `vote.foodTypeId` or `!!vote`:** find and update them all.

## Docs
- CLAUDE.md: the "Voting" bullet now says 3 votes a day, each for a different item, counted from `votes` (rows are marked `cleared_at` and never deleted), and that the profile's `last_voted_*` columns are unused. The new migration must land on `master` first.
- Plan copied to `#doc/claude-plans/three-votes-per-day.md`.
- The App Context and DB design PDFs say "vote daily"; flag them to the team.

## Verification
1. `npx tsc --noEmit`, `npx expo lint`, `npm run build:web`.
2. After `npx supabase db push`, in the SQL editor as a test user (or through the app):
   - Vote for A, B and C. A 4th vote fails with `no_votes_left`.
   - A second vote for A on the same day fails with `already_voted_for_type`.
   - Donate A: A's rows get `cleared_at`, its count drops to 0, and the user still has 0 votes left. A voter notification is still sent.
3. In the app:
   - The Vote tab shows 3 badges and the count of votes left.
   - Tiles dim and the countdown appears only after the 3rd vote.
   - The food type page button states are right.
   - Home's mascot text changes.
   - After campus midnight, everything resets.
