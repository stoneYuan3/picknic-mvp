# UI overhaul, Step 1: onboarding, Home, and the shared UI (palette, font, nav, mascot)

## Context
The team is overhauling the UI in three steps: (1) onboarding, Home and the shared UI, (2) the Vote page and voting, (3) the donation flow. This plan covers **Step 1 only**.
- Assets are in `#doc/assets/new-ui/`. Mockups and notes are in `#doc/assets/new-ui-examples/` (`onboard/`, `home.png`, `note-home.txt`, `nav-bar.png`).
- After this step, signed-in users **land on Home** (today they land on Vote).
- Work happens on the current branch, `ui-remake`, which already includes label-check and cleanup through PR #6.

Decided with the user:
- **Sign-up keeps nickname, email and password**, plus the 6-digit email code. Only the look changes; the mockup's first and last name fields aren't used. The Student union field is left out (onboard notes).
- **The Fridge feed tab goes away.** A **"View All"** link beside Home's "Recent" opens a Fridge Feed page that isn't in the nav.
- **The font changes to Poppins.**
- **Light only for now.** The colour tokens stay structured so a dark palette can come back once it's designed.

Out of scope here: the voting UI and logic (Step 2), the donation flow screens (Step 3), and the notification bell's behaviour. The bell is shown but does nothing (note-home.txt).

## Design tokens ([src/constants/theme.ts](src/constants/theme.ts))
Colours are taken from the asset SVGs and mockups. `Colors.light` is replaced; `Colors.dark` points at the same palette with a comment, so every `useTheme()` caller keeps working.

| Token | Value | Use |
|---|---|---|
| `background` | `#FFFBF4` (cream) | Screens, nav bump, inactive nav icons |
| `surface` | `#FFFFFF` | Cards |
| `primary` | `#61B9B0` (teal) | Buttons, nav bar, dashed frames, chips |
| `onPrimary` | `#1A1A1A` | Button text (black on teal, as in the mockups) |
| `primaryText` (new) | `#2F7D75` | Teal **text and links**. `#61B9B0` on cream is only about 2.3:1 contrast, which fails readability (WCAG AA) for students |
| `navActive` (new) | `#00254A` (navy) | Active nav icon and label |
| `accent` (new) | `#F3C14E` (yellow) | Mascot speech bubbles |
| `inputFill` (new) | `#A9DCD6` | Pill text fields |
| `text`, `textSecondary` | `#1A1A1A`, `#5C5C5C` | Body text |
| `line`, `backgroundElement`, `backgroundSelected` | Warm greys derived from the cream | |
| `danger` | `#B3261E` | Unchanged |

- **Font:** `npx expo install @expo-google-fonts/poppins`, then remove `@expo-google-fonts/familjen-grotesk`. `BrandFonts` maps to the Poppins 400/500/600/700 families, loaded in [src/app/_layout.tsx](src/app/_layout.tsx). [themed-text.tsx](src/components/themed-text.tsx) keeps its types, and its hard-coded `linkPrimary` colour becomes the `primaryText` token.
- **Light only:** set `app.json` `userInterfaceStyle: "light"`, and the root `ThemeProvider` always uses the light theme.
- **PWA colours:** `public/manifest.json` and the `<meta name="theme-color">` in `_layout.tsx` change to background `#FFFBF4` and theme `#61B9B0`. The app icons stay as they are, because no icon artwork was supplied.

## Assets
Copy into `assets/images/ui/`. They're bundled, so the service worker's existing png and svg globs cache them for offline use:
- `picknic-logo.png` (the fridge-basket), `picknic-logo-text.png` (the wordmark), `mascot-happy.png`, `nav-active-bg.png`
- `icon-{home,vote,donate,profile}{,-active}.svg`, `notification-bell.svg`
- `home-news-0.png` (poster). Not copied: `home-news-1.png` is a grey placeholder and `home-news-0 - Copy.png` is a duplicate.

SVGs render with `expo-image`, which handles SVG on iOS, Android and web, so no new dependency is needed.
**Flag for the designer:** the PNGs are 1× and small (the logo is 178×302, the wordmark 252×67, the posters 372×200), so they'll look soft on phone screens. Ask for @2x/@3x or SVG exports. The code won't need changing when they're swapped in.

## Shared components (new, in `src/components/brand/`)
- `wordmark.tsx`: the `picknic-logo-text.png` wordmark at a given width.
- `mascot.tsx`: `<Mascot bubble?: string | ReactNode />`, the basket mascot with an optional yellow speech bubble (`accent`), as in the sign-up and Home mockups.
- `pill-field.tsx` (or restyle [text-field.tsx](src/components/ui/text-field.tsx) directly): a label above a fully rounded `inputFill` field. Restyling `TextField` updates every form at once. That's preferred, because Step 3 restyles the donation form anyway.
- [button.tsx](src/components/ui/button.tsx): teal fill, black bold text, radius 8 and height 52, matching "Get Started". The `secondary` variant becomes a teal outline.
- [screen-header.tsx](src/components/screen-header.tsx): the wordmark replaces the "PickNic" text. Optional `right` slot for the bell.
- [category-chips](src/components/food/category-chips.tsx) and [chip](src/components/ui/chip.tsx): teal outline, with a filled teal "All" when selected (`vote-page.png`). They mostly pick this up from the tokens.

## Sizes (reference screen 402 × 874)
- Nav icons are 24 × 24.
- On Home and Vote the mascot is fixed (`src/components/brand/floating-mascot.tsx`): 120 × 95, 10 px from the right edge and 10 px above the nav bar's top edge (the active tab's bump doesn't count). Scrolling content pads its bottom by `MASCOT_CLEARANCE`.

## Main nav ([src/components/app-tabs.tsx](src/components/app-tabs.tsx))
Restyle to match `nav-bar.png`, keeping the `expo-router/ui` `Tabs`:
- Tabs: **Home** (`/`), **Vote** (`/vote`), **Donation** (`/donate`), **Profile** (`/profile`).
- The bar is teal. Inactive tabs have a cream icon (the plain SVG) and a cream label.
- The active tab has `nav-active-bg.png` as a cream bump rising behind the icon above the bar, the `-active` SVG and a navy label set slightly lower.
- Keep the bottom safe-area inset and the 480 px max width. On web the bump sits behind the content's bottom edge, so `TabSlot` content needs bottom padding equal to the bump overhang.

## Routes
- `src/app/(app)/index.tsx` becomes **Home** (new screen, below).
- `src/app/(app)/vote.tsx`: today's Vote screen moves here unchanged apart from the shared restyle. Step 2 rebuilds it. The `NotificationPrompt` moves from Vote to Home, which is now the landing tab.
- `src/app/(app)/feed.tsx` moves to `src/app/feed.tsx`: the Fridge Feed page, outside the tabs, with a back button. It's added to the signed-in `Stack.Protected` group in `_layout.tsx`. The fallback `router.replace('/feed')` in [donation/[id].tsx](src/app/donation/[id].tsx#L39) still works.
- `src/app/welcome.tsx` (new) becomes the **first screen of the signed-out group**, so signed-out visits redirect to it instead of `/sign-in` (`redirectTo="/welcome"`).

## Onboarding
- **Splash** (`0-starting-splash-screen.png`): replace the Expo template's `AnimatedSplashOverlay` (`expo-logo.png`, and `null` on web) with `src/components/splash-intro.tsx`.
  - It shows the cream screen with the fridge-basket logo, the wordmark and "Pick what you need. Share what you can."
  - It's shown on every cold start until fonts and the session are ready, for at least about 800 ms, then fades out with Reanimated. It works on web and native.
  - The native splash in `app.json` (`expo-splash-screen`) changes to background `#FFFBF4` with `picknic-logo.png`, so the hand-off doesn't flash blue (`#208AEF` today).
- **Welcome** (`1-get-started.png`): logo, "Welcome to" plus the wordmark, the tagline, **Get Started** (to `/sign-up`) and "Already have an account? **Log in**" (to `/sign-in`).
- **Sign up / Log in / Verify** share a new [auth-screen.tsx](src/components/auth/auth-screen.tsx) layout: the mascot with a speech bubble at the top, then a bold title ("Sign Up", "Log In", "Check your email"), then the form at the bottom (`2-sign-up-form.png`; onboard notes: "log in uses the same style").
  - The fields and logic in [sign-up.tsx](src/app/sign-up.tsx), [sign-in.tsx](src/app/sign-in.tsx) and [verify.tsx](src/app/verify.tsx) are unchanged.
  - Proposed bubble copy, replacing the mockup's Lorem ipsum:
    - Sign up: "Hi! Sign up with your student email to vote and donate."
    - Log in: "Welcome back! Let's see what's in the fridge."
    - Verify: "Almost there! Enter the code we emailed you."

## Home (`home.png`, `note-home.txt`): `src/app/(app)/index.tsx`
- **Header:** the wordmark on the left and the bell on the right. The bell has `accessibilityLabel="Notifications (coming soon)"` and no action.
- **Poster slider:** `src/components/home/poster-carousel.tsx`.
  - A horizontal paging `ScrollView` of the posters (an array in one file, so adding a poster is a one-line change).
  - Dot indicator, with the active dot stretched into a teal pill. The dots are hidden when there's only one poster.
  - Manual swipe only; no auto-advance.
- **Recent:** the 3 most recent donations, with a "**View All**" link (`primaryText`) to `/feed`.
  - Three square photo tiles with the item name over the photo, like the food-type tile style.
  - Empty slots show nothing (blank cells keep the tiles a third of the width).
  - Tapping a tile opens `donation/[id]`.
- **Quick Pick:** "Food is getting expired soon. Grab what you need and share with your friend." (the mockup's typos "Garb" and "expired" are fixed).
  - Shows the **6 donations closest to expiry** in a 3×2 grid, using the same tile plus a "Best before Mon D" caption.
  - With nothing listed, nothing shows below the description.
  - The mascot sits at the bottom right. In Step 1 its bubble reads "Voting opens soon!"; Step 2 replaces it with the real countdown.
- **Data:** reuse [use-fridge-feed.ts](src/hooks/use-fridge-feed.ts), which is cache-first, works offline and refreshes on focus. One feed load serves both sections:
  - [feed.ts](src/lib/donations/feed.ts) `fetchFeed` also selects `expires_on`, which is added to `FeedItem`.
  - Recent is `items.slice(0, 3)`, since the feed is already newest first.
  - Quick Pick is the items sorted by `expires_on` ascending, taking 6. The feed already hides expired and 2-month-old items.
  - Older cached items without `expires_on` sort last.
- `NotificationPrompt` renders here.

## Other screens
- **Donate** (`(app)/donate.tsx`) and **Profile** pick up the new tokens, font, `ScreenHeader`, buttons and fields automatically. There's no layout work there until Step 3.
- Search for hard-coded colours (`#1F5A3A`, `#FFFFFF`, etc.) outside the guided camera, whose camera overlay intentionally keeps its own colours, and replace them with tokens.

## Docs
- `#doc/claude-plans/ui-overhaul-step-1.md`: this plan.
- CLAUDE.md "Current phase": add a line on the overhaul (Steps 1–3, Home as the landing page, Poppins, light-only palette tokens, the feed moved to `/feed`). Fix the stale "Built on v3: … Vote / Donate / Fridge feed / Profile tabs" wording.

## Verification
1. Run `npx tsc --noEmit` and `npx expo lint`. The only lint error should be the one already in `use-color-scheme.web.ts`.
2. In `npx expo start --web`, at phone width, compare against the mockups:
   - Signed out: splash, then Welcome. Get Started leads to Sign Up (mascot, bubble, pill fields), and Log in leads to Log In in the same style. Sign-up still goes to Verify, and sign-in still works.
   - Signed in: lands on **Home**. The nav shows Home / Vote / Donation / Profile, the active bump moves with the selected tab, and the labels stay readable.
   - Home shows the poster, Recent (3) and View All (leading to the Fridge Feed page, with Back returning), Quick Pick (6, soonest expiry first), the mascot, and the bell.
   - Vote, Donate, Profile, the donation page and the donate flow all still work in the new palette and font.
3. Run `npm run build:web` and `npx serve dist`, load once online, then go offline and reload. Check that the splash, Welcome, Home (from the cached feed), the fonts and all new images still show.
4. On an iPhone in Safari (installed PWA): the safe areas look right, the nav bump isn't clipped, and nothing scrolls sideways.
