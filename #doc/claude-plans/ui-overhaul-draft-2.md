# UI overhaul draft 2: Donation tab, donate flow inputs, Home

## Context
New mockups in `#doc/draft-2-1202/donation/` (Donation.png, Home.png, Item Details / Review / Success, bell SVGs, placeholder mascot, news-1 poster) update the Donation tab, the shared inputs, the "Your donation" card, the mascot bubbles and Home. Goals:
- The Donation tab drops the "Student Choice" chip, and "All" shows Student Picks and Students Also Voted For.
- Empty slots show a mascot placeholder tile.
- The Donation tab header is compact and pinned.
- The search bar gets voice input (web only).
- Inputs get the new style app-wide.

Decisions confirmed with the user:
- **Quick Pick:** shows items whose best-before is within 7 days.
- **Also Voted:** only food types that have votes. Its View more page lists every type.
- **Donation header:** pinned, at most 1/3 of the screen height.
- **Voice input:** web only.

## 1. Assets
Copy these from `#doc/draft-2-1202/donation/` into `assets/images/ui/`:
- `empty-item-placeholder-mascot.png`
- `home-news-1.png`
- `all-caught-up-bell.svg` (the alarm-clock art for All Caught Up)
- `notification-bell-active.svg` (the bell with a red #B8003A dot)
- `notification-bell.svg`, replacing the existing file

## 2. Theme ([src/constants/theme.ts](src/constants/theme.ts))
Add these tokens to the shared palette:
- `accentSoft: '#FFD36B'`: the "Your donation" banner.
- `fieldLabel: '#374151'`: the slate field labels in the mockup.
- `alert: '#B8003A'`: the unread colour, matching the SVG.

## 3. Placeholder tile (new `src/components/ui/placeholder-tile.tsx`)
- `PlaceholderTile({ caption?, aspectRatio })`: dashed `primary` border, `primarySoft` fill, radius 12, the grey mascot centred, and an optional small caption under it.
- It's used by the food-type grids (aspect 1/1.1, no caption) and Home Recent (square, "The fridge is quiet right now!").
- `FoodTypeGrid` ([src/components/food/food-type-grid.tsx](src/components/food/food-type-grid.tsx)) gets a `slots?: number` prop. When it's set, the grid pads with `PlaceholderTile`s up to `slots`. Without it, the grid keeps today's blank padding.

## 4. Donation tab ([src/app/(app)/donate.tsx](src/app/(app)/donate.tsx), [src/lib/votes.ts](src/lib/votes.ts))
**Ranking.** Add `rankByVotes(foodTypes, votes)` to `votes.ts`: every type, most votes first, then A–Z. `byVotes` stays for any other callers.

**Chips.** Remove `STUDENT_CHOICE` and its `leading` chip. `chosen` defaults to `null` (All).

**All, with no search:**
- **Student Picks:** `rankByVotes(...).slice(0, 6)`, with vote pills. Types with 0 votes are included. `slots={6}` fills with placeholders when the catalog has fewer than 6 types.
- **Students Also Voted For:** the ranked list after the top 6, filtered to votes > 0, first 3. No vote pills (`votes` not passed), and `slots={3}` fills empty spots with placeholders. The section always shows, with its "View more" link.
- A spinner (`CatalogState`) shows while the vote counts load.

**Category chip or search:** unchanged (A–Z grid with pills; "No food types match your search.").

**Pinned header:**
- The title, question, subtitle, `SearchField` and `CategoryChips` move out of the `ScrollView` into a fixed `View`. It's capped at `maxHeight: useWindowDimensions().height / 3`, with `overflow: 'hidden'`.
- Type is compacted to the mockup: title 24 Bold; question 18 SemiBold; subtitle 14/20 with `numberOfLines={2}`; header gap `Spacing.two`.
- Only the grids scroll.

**View more** ([src/app/donate/voted.tsx](src/app/donate/voted.tsx)): uses `rankByVotes` over all types, with no `votes` prop (no pills). The empty text becomes a `CatalogState`.

## 5. Mascot speech bubbles
- [src/components/brand/mascot.tsx](src/components/brand/mascot.tsx) gets `bubbleVariant?: 'accent' | 'outline'` (default `accent`):
  - `accent`: yellow fill, black text (Home countdown, Success map label).
  - `outline`: `surface` fill, 1.5px `primary` border, black text.
  - Drop the tail dot to match both mockups.
- `FloatingMascot` passes `bubbleVariant` through.
- [src/components/brand/request-bubble.tsx](src/components/brand/request-bubble.tsx): the Request button becomes a yellow `accent` rounded rectangle (radius 6) with black SemiBold text, stretched to the bubble width, per Donation.png.
- The Vote and Donation tabs pass `bubbleVariant="outline"`. Home keeps its current countdown text, in the yellow bubble.

## 6. Inputs (applies everywhere)
**Shared field style.** Export a shared `fieldBox(theme, invalid)` style from [src/components/ui/text-field.tsx](src/components/ui/text-field.tsx):
- `surface` (white) fill, pill radius, 1px `line` border, minHeight 52.
- `boxShadow: '0 3px 0 <primary>, 0 4px 10px rgba(0,0,0,0.06)'` (RN 0.88 `boxShadow` works on all platforms). When invalid, the border and the 3px edge use `danger`.

**Labels.** `TextField` and [src/components/donate/form-field.tsx](src/components/donate/form-field.tsx) labels become Poppins SemiBold 14/20 in `fieldLabel`.

**Date fields** use the same box:
- [expiry-date-field.tsx](src/components/donate/expiry-date-field.tsx): the calendar icon moves to the right, with placeholder "yyyy-mm-dd".
- [expiry-date-field.web.tsx](src/components/donate/expiry-date-field.web.tsx): the inline CSS takes the same values (a CSS `box-shadow` string).

**No screen changes needed.** Every caller (sign-in/up, verify, forgot-password, account, food-type/new, donate step 3, review edits) already uses these components, so they pick up the new style. The `food-type/new` multiline style is checked so it still looks right.

**Search field.** [src/components/ui/search-field.tsx](src/components/ui/search-field.tsx) keeps its light-teal pill, adds a soft shadow and gets the mic (section 7).

## 7. Voice search (web only)
**New hook: `src/hooks/use-voice-input.ts`.**
- It detects `window.SpeechRecognition ?? window.webkitSpeechRecognition`, only when `Platform.OS === 'web'`, using minimal local types.
- It returns `{ supported, listening, start, stop }`.
- `start(onText)` runs one recognition: `lang: 'en-CA'`, `interimResults: true`. Each result replaces the query.
- Errors (permission denied, no network) just stop listening.
- It aborts on unmount.

**`SearchField`.**
- It shows a Feather `mic` button on the right only when `supported`.
- While listening, the icon turns `primaryText` and the placeholder reads "Listening…".
- The button has an accessibility label of "Search by voice".

This adds no dependency and costs nothing. The mic shows wherever `SearchField` is used: Vote, Donation and the food-type picker.

## 8. "Your donation" banner (Item Details, Review, Success)
**New `src/components/donate/donation-banner.tsx`.**
- `accentSoft` fill, radius 12, padding 12, soft shadow.
- A 90×90 photo (radius 10).
- "Your donation" regular 16, then the name in Bold 20.
- `mascot-happy.png` peeks in from the right edge, clipped by `overflow: hidden`, as in the mockups.

**Where it's used.**
- `FoodTypeSummary` in [item-details-step.tsx](src/components/donate/item-details-step.tsx) renders it.
- The header of `DonationCard` in [donation-card.tsx](src/components/donate/donation-card.tsx) renders it too. Remove the "gradient left for later" comment.

## 9. Home ([src/app/(app)/index.tsx](src/app/(app)/index.tsx))
**Bell.** Use the `notification-bell-active.svg` source when `unreadCount > 0`, otherwise the plain bell. Remove the `bellDot` view and style. Size 36×36.

**Carousel.** In [poster-carousel.tsx](src/components/home/poster-carousel.tsx), add `{ source: home-news-1.png, label: 'New item: Orange Juice' }` to `POSTERS`. With two posters, the dots appear.

**Recent.** Empty slots render `PlaceholderTile` (square, caption "The fridge is quiet right now!") instead of blank views.

**Quick Pick.**
- Filter the feed to `expires_on` from `campusToday()` through today + 7 days (string compare on YYYY-MM-DD), sort by soonest first, then take 6.
- If that leaves nothing, render a new `AllCaughtUpCard` (in `src/components/home/`):
  - a dashed `primary` border on a `primarySoft` fill;
  - the `all-caught-up-bell.svg` art;
  - "All Caught up!" in Bold 20;
  - "Everything is fresh! Check back later for items that need rescuing."
- 1–2 items keep the blank padding (no placeholders).
- A small `addDays` helper goes in [src/lib/campus-date.ts](src/lib/campus-date.ts) if one doesn't already exist.

## 10. Docs
- Record this step in a `#doc/claude-plans/ui-overhaul-draft-2.md` plan copy.
- Update CLAUDE.md "Current phase" in one line:
  - the Donation chips: All = Picks + Also Voted, no Student Choice;
  - web voice search;
  - the new input style.

## Verification
- Run `npx tsc --noEmit` and `npx expo lint`.
- Use `npx expo start --web` and check in a mobile-size viewport:
  - **Donation tab:**
    - The header stays ≤ 1/3 of the height and doesn't scroll.
    - All shows 6 picks with pills, including 0-vote types.
    - Also Voted shows only voted types with no pills, and placeholders when there are fewer than 3.
    - View more lists every type in vote then A–Z order, with no pills.
    - Category chips and search still work.
  - **Mic:** the mic shows in Chrome. Dictating fills the search. In a browser without Speech API support, the mic is hidden.
  - **Inputs:** sign-in, account, food-type/new and donate step 3 show white pill fields with a teal bottom edge, and a red edge on error. The date field matches on web.
  - **Donate flow:** step 3, Review and Success show the yellow banner with the peeking mascot.
  - **Home:**
    - The bell is red-dotted only while there are unread items.
    - The carousel has 2 posters with dots.
    - Recent with fewer than 3 donations shows mascot placeholders.
    - Quick Pick shows the All Caught Up card when nothing expires within 7 days.
    - The countdown bubble is yellow. The Vote and Donation request bubbles are white with a teal border and a yellow Request button.
- Check one native screen (Expo Go or a dev build) for the `boxShadow` rendering, and that the mic is absent there.
