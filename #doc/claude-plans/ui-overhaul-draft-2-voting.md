# P1: voting UI batch (draft-2-1202/voting) + small fixes

## Context
A new batch of mockups in `#doc/draft-2-1202/voting/` updates the Vote tab, the vote confirm modal, the vote-confirmed popup, My Picks and Notifications. There are also a few fixes elsewhere: placeholder captions, the nav bar on the two forms, per-step dash gradients in the donation form, and the stacking order of the mascot and its speech bubble. The fields on the food type detail page (Pack Size, Calories) are **out of scope** and come in the next phase.

## Changes

### 1. Compact Vote header (match Donation)
[src/app/(app)/vote.tsx](src/app/(app)/vote.tsx): give the pinned header Donation's compact metrics from [donate.tsx](src/app/(app)/donate.tsx): `gap: Spacing.one`, `paddingTop: Spacing.two`, search wrapped with `paddingTop: Spacing.one`, the subtitle at 13/18 with `numberOfLines={2}`, and the question at 18 SemiBold. Keep the wordmark + My Picks row (smaller wordmark, ~130) and Votes left, as in `Voting.png`. Remove the `filters` gap of `Spacing.three`. Don't use `ScreenHeader` here (it has fixed large spacing), so other screens stay the same.

### 2. Vote-confirmed popup (`vote-delay-screen.png`)
[src/components/vote/vote-confirmed-toast.tsx](src/components/vote/vote-confirmed-toast.tsx): restyle only. The logic stays: it auto-closes (raise `AUTO_CLOSE_MS` to ~3000) and a tap anywhere closes it.
- Cream card (`surface`), radius 20, **teal bottom edge** (`borderBottomWidth: 6`, `primary`), text left-aligned in the left ~60%: "Vote confirmed! You have **N votes left** (orange) today." (SemiBold 22).
- Mascot (~150 wide) absolute at the card's right, poking above its top edge and drawn over the card.

### 3. Placeholder caption
[src/components/food/food-type-grid.tsx](src/components/food/food-type-grid.tsx): pass `caption="The fridge is quiet right now!"` to every `PlaceholderTile`, as Home already does (Student Picks / Students Also Voted For on Donation). Check the caption still fits in the 1/1.1 tile at the existing 11/14 size (2 lines).

### 4. Confirm vote modal (`Item detail-confirm-vote.png`)
[src/components/vote/confirm-dialog.tsx](src/components/vote/confirm-dialog.tsx) (only used by [food-type/[id].tsx](src/app/food-type/[id].tsx)), redesigned:
- Mascot (~180 wide) centred, overlapping the card's top edge (negative margin, card gets top padding).
- Title "Confirm Your Vote!" (Bold 26, centred), "You are voting for" (18, centred), then **NAME.** (Bold 22, uppercase, centred).
- Row: "vote {used+1} of 3 for today" + yellow (`accent`) pill "{left-1} left for today" ("last vote today" when `left === 1`).
- Cancel (secondary/outline) | Confirm (primary). The error line stays.
- New props: `foodName`, `voteNumber`, `leftAfter` replace `title/message/note`. Update the call site in `food-type/[id].tsx` (`voteNumber = picks.length + 1`, `DAILY_VOTES` from `src/lib/votes.ts`).

### 5. My Picks (`my-picks.png`)
[src/app/vote/my-picks.tsx](src/app/vote/my-picks.tsx) + new `src/components/vote/top-pick-card.tsx`:
- **Top Pick card** at the top of the list. It's computed from `useMyPicks().days`: votes from the last 7 campus days (`date >= addDays(campusToday(), -6)`, helpers in `src/lib/campus-date.ts`), counted per food type. Shown when the most-voted type has **≥ 3** votes (the user's "more than 3" read as the mockup's "3+"). Ties go to the most recent. Text: yellow pill "★ Your Top Pick", "You have voted for {name} 3+ times!", "You've backed this item 3+ times—your votes help show donors what students want most." The mascot sits on the right, cut off by the card edge. Teal bottom edge, same as #2.
- Day headings: 24 Regular (larger, as in the mockup). The grid stays unchanged.

### 6. Notifications (`Notification.png`, `APP BG 1.png`)
- Copy `#doc/draft-2-1202/voting/APP BG 1.png` → `assets/images/ui/app-bg.png`.
- [src/components/page-screen.tsx](src/components/page-screen.tsx): optional `background?: ImageSource` prop, drawn as a full-screen `expo-image` (`contentFit="cover"`) behind the safe-area column. [notifications.tsx](src/app/notifications.tsx) passes it.
- [notification-card.tsx](src/components/notifications/notification-card.tsx): teal bottom edge (`borderBottomWidth: 6`, `primary`) as in the mockup. The read card is white (`surface`), the unread one light teal (unchanged). The "Mark all read" link stays `primaryText` (the project's contrast rule for teal text).

### 7. Nav bar on the donation form and Request form
The bar is **fully interactive**: it's the quick way out of a form. Tapping any tab, including the highlighted one, leaves the form at once and opens that tab, with no "are you sure" prompt. The donation draft is kept offline, as it already is. An unfinished Request form is just discarded, since nothing was created yet.
- [src/components/app-tabs.tsx](src/components/app-tabs.tsx): export a presentational `StaticNavBar({ active })` that reuses `BottomNav` + `NavButton` (the `TAB_HREFS` map); its buttons call `router.navigate(href)`. `AppTabs` itself stays the same.
- [donation/new.tsx](src/app/donation/new.tsx): `SafeAreaView edges={['top']}` and `<StaticNavBar active="donate" />` at the bottom. Content gets bottom padding `NavBumpOverhang` so the bump doesn't cover the buttons. Drafts are already saved offline, so leaving through a tab loses nothing.
- [food-type/new.tsx](src/app/food-type/new.tsx): same. The highlighted tab is the one the user came from (Vote or Donation), read from a `from` param (`'vote' | 'donate'`, default `donate`). The form shows no speech bubble. `RequestBubble` ([request-bubble.tsx](src/components/brand/request-bubble.tsx)) is touched only because its Request button is the one place that opens this form: its `router.push('/food-type/new')` gets `params: { from }`, and `from` comes from `usePathname()`. That one line is the only change there.
- [src/app/_layout.tsx](src/app/_layout.tsx): drop `presentation: 'modal'` from those two routes (a modal with a tab bar looks wrong on native).

### 8. Per-step dash gradients in the donation form
[src/components/donate/step-progress.tsx](src/components/donate/step-progress.tsx): add an optional `gradients?: Record<number, readonly [string, string]>`. With no entry for a step, it falls back to `CURRENT_GRADIENT`. Each CSS gradient is clipped to the dash, so its visible endpoints are precomputed (linear interpolation of #61B9B0 → #FAC750):
- step 1 (item photo): unchanged `#61B9B0 → #AAC082`
- step 2 (nutrition facts, −34.46% → 169.21%): `#7BBBA0 → #C6C271`
- step 3 (item details, −70.34% → 135.59%): `#95BE8F → #E0C561`
- step 4 (review, −105.93% → 100%): `#B0C07F → #FAC750`

`donation/new.tsx` passes these as `DONATION_GRADIENTS`. The Request form doesn't change.

### 9. Mascot / bubble / nav stacking
Target order, top to bottom: mascot, then bubble, then nav bar.
- [mascot.tsx](src/components/brand/mascot.tsx): remove `zIndex: 1` from `bubble` so the basket image, rendered after it, is drawn over the bubble's overlap (applies everywhere: Home, Vote, Donation, sign-in).
- Nav bar under the group: the active tab's bump is a later sibling of `TabSlot`, so it is drawn over anything inside a screen. Fix: new `src/components/brand/mascot-layer.tsx` with `MascotLayerProvider` + `MascotLayerHost`. `AppTabs` wraps everything in the provider and renders the host **after** `TabList`, absolutely positioned (`bottom = NavBarHeight + insets.bottom`, centred `MaxContentWidth` column, `pointerEvents="box-none"`). [floating-mascot.tsx](src/components/brand/floating-mascot.tsx) no longer renders in place. Instead it registers its `<Mascot>` with the layer in `useFocusEffect` (cleared on blur), with a stable setter context separate from the node context so updates don't loop. The call sites (Home, Vote, Donation) and `MASCOT_CLEARANCE` don't change.

## Docs
Update the CLAUDE.md "Current phase" notes in one line each (Top Pick rule, StaticNavBar on forms, mascot layer). Add a short plan `#doc/claude-plans/ui-overhaul-draft-2-voting.md` mirroring this file.

## Verification
- `npx tsc --noEmit` and `npx expo lint`.
- `npx expo start --web`, phone-sized viewport:
  - Vote: the header is compact; casting a vote shows the new popup, which closes on a tap and after about 3s; the 3rd vote still shows the locked modal.
  - Food type page: the new confirm modal shows the correct "vote N of 3" and "left" pill.
  - My Picks: the Top Pick card shows only with ≥3 votes for one type in 7 days.
  - Notifications: the patterned background and the teal card edges are visible.
  - Donation tab: placeholders show the caption.
  - Donation form: the nav bar is visible, a tab press leaves the form, the draft survives, and each step's dash has its gradient.
  - Request form from Vote and from Donation: the matching tab is active.
  - Vote/Donation tabs: the basket is drawn over the bubble, and both are drawn over the nav bump (compare with the user's screenshot).
