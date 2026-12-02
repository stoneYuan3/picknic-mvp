# My Picks: voting history (`#doc/assets/new-vote-ui/my-pick.png`)

## Context
The team wants students to see their voting history. The mockup `my-pick.png` shows a "My Picks" page (back arrow and title) with picks grouped by day ("Today", "Yesterday", "29 Nov"), each group a row of food type tiles.

The data is already there. Since `20261203120000_three_votes_per_day.sql`, a donation marks votes `cleared_at` instead of deleting them, so every vote row is kept. Votes cleared by donations *before* that migration were deleted and can't come back, so history is complete from that migration on. **No database change is needed:** students can already read their own `votes` rows through the existing "Users read own votes" access rule and `grant select`.

Decisions:
- History covers the **last 30 campus days**.
- All picks look the same **as drawn**, with no "in fridge" badge.
- The only entry point is a **"My Picks" button on the Vote page**.
- Tapping a pick does nothing.
- The locked modal's "View my picks" keeps its current behaviour (it closes).

## Changes
1. **[src/lib/votes.ts](src/lib/votes.ts)**: add `fetchMyPicks(userId)`.
   - Query: `supabase.from('votes').select('voted_on, created_at, food_type:food_type_id (id, name, photo_path, category_id, is_official)').eq('user_id', userId).gte('voted_on', <campus today − 29 days>).order('voted_on', { ascending: false }).order('created_at')`.
   - Returns `{ date: string; foodTypes: FoodType[] }[]`, one entry per day, newest first, or `undefined` on error/offline.
   - The join reads each type straight from `food_type`, so picks of types that are hidden now still show their name and photo. The catalog filters hidden types out, so it can't be used for this.
   - `HISTORY_DAYS = 30`.
2. **[src/lib/campus-date.ts](src/lib/campus-date.ts)**: two small helpers.
   - `addDays(date, n)`: YYYY-MM-DD arithmetic in UTC, so it's safe across time zones.
   - `campusDayLabel(date)`: "Today", "Yesterday", otherwise "29 Nov" (`en-GB` day + short month; the year is added only when it differs from this year).
3. **`src/hooks/use-my-picks.ts`** (new): shows the saved copy first, then the server, like [use-today-vote.ts](src/hooks/use-today-vote.ts).
   - Saved under `myPicks:<userId>` with `getKV`/`setKV`, so the history shows offline.
   - Reloads on focus.
   - Returns `{ days, loading, error, reload }`.
4. **`src/app/vote/my-picks.tsx`** (new route `/vote/my-picks`, registered in [src/app/_layout.tsx](src/app/_layout.tsx) next to `donate/voted`).
   - `PageScreen` ([page-screen.tsx](src/components/page-screen.tsx)) titled "My Picks", falling back to `/vote`.
   - A ScrollView of day sections: the label as a section heading (as in the mockup), then `FoodTypeGrid`.
   - Empty state: "No picks yet. Vote for what you'd like in the fridge." Loading and offline states follow [donate/voted.tsx](src/app/donate/voted.tsx).
5. **Non-tappable tiles:**
   - [src/components/food/food-type-grid.tsx](src/components/food/food-type-grid.tsx): `onSelect` becomes optional.
   - [src/components/food/food-type-tile.tsx](src/components/food/food-type-tile.tsx): sets `accessibilityRole="button"` and the pressed style only when `onPress` is given. My Picks tiles are plain images with names.
6. **[src/app/(app)/vote.tsx](src/app/(app)/vote.tsx)**: a teal "My Picks" button in `ScreenHeader`'s existing `right` slot (Voting.png), opening `/vote/my-picks`. It uses the compact styling of Home's header action, if there is one, or a small teal pill.
7. **Docs:**
   - CLAUDE.md Voting bullet: My Picks is built (30 days, its route and where history comes from); remove it from the "Later" list.
   - Plan copied to `#doc/claude-plans/my-picks.md`.

## Verification
1. `npx tsc --noEmit`, `npx expo lint`, `npm run build:web`.
2. App:
   - Vote → My Picks shows today's picks under "Today". With older test votes, "Yesterday" and dated groups appear, newest first, picks in voting order.
   - A pick whose type is now hidden still shows its photo and name.
   - Tiles don't react to taps.
   - Back returns to Vote.
   - Opening My Picks again offline shows the saved history.
   - A brand-new account sees the empty state.
3. Optional SQL to seed history for testing: insert `votes` rows for your user with earlier `voted_on` dates.
