# User-test tracking for the donation flow

> Status: built 2026-12-06. Where the build differs from the sections below, the **Built** section wins.

## Built (2026-12-06)
Changes from the original proposal:
- **Visible controls in test builds.** Profile has a "User test" card with a **Start a test session** button. While a session runs, it reads **End session**, which asks before ending. The card only appears when the build has `EXPO_PUBLIC_STUDY_MODE=1`, so students never see it. This replaces the hidden 5-tap entry and the `/study` page.
- **Labels fill in automatically, per phone.** The team uses 4–5 shared phones, so each phone gets a letter, set once on Profile and kept on the phone. Its sessions are numbered A-01, A-02, B-01… This works offline, and no two phones give the same label. The label replaces the participant code: the column is `session_label`.
- **Uploads at End.** Events wait on the phone during a session, so no network calls happen during the test. Ending the session uploads them with a `ux_sessions` row. If the phone is offline, the card shows "N events waiting to upload" with Retry, and the upload is also retried when the app opens, comes back to the foreground or goes online (`src/components/study-sync.tsx`).
- **Migration** `supabase/migrations/20261206120000_ux_events.sql`. It is named after `20261205120000_passwordless_signup.sql`, so `db push` doesn't refuse it.
- **Files:**
  - `src/lib/study.ts`: the logger
  - `src/hooks/use-study-session.ts`: the hook for the UI
  - `src/components/study-session-card.tsx`: the Profile card
  - `src/components/study-sync.tsx`: retries uploads and records background/foreground
  - Event calls in `src/app/(app)/donate.tsx`, `src/app/donate/voted.tsx`, `src/app/donation/new.tsx`, `src/components/donate/donation-review.tsx` and `src/components/ui/button.tsx`
  - The Donation tab header shows "● A-03" while a session is recording.

### Facilitator script
1. **Once per phone:** open Profile → User test, enter the phone's letter (A, B, C…) and save it.
2. **Before each tester:** tap **Start a test session**. Note the label shown, e.g. A-03.
3. Hand the phone to the tester.
4. Take the phone back and tap **End session**, then confirm.
5. If "events waiting to upload" shows, tap Retry once the phone is online.

**Export:** Dashboard → Table Editor → `ux_donation_attempts` (one row per attempt), `ux_sessions` or `ux_events` → Export CSV.

**After the study:** `truncate ux_events, ux_sessions;`. Then deploy a build without `EXPO_PUBLIC_STUDY_MODE`.

## Context
The team is running a user test and needs to know how long each tester takes to donate, with tester data kept apart on a shared phone and an easy CSV export. Decided with the user:
- **Separation:** shared phone, with a participant code per tester typed in by the facilitator.
- **Storage and export:** a Supabase table plus a summary view, downloaded as CSV from the dashboard.

### Opinion on the proposed metric
"Tap a food type on the Donation tab → tap Share donation" is the right headline number. I'd add five things so the number can be trusted and explained:
1. **Step splits:** time on item photo, label photos, details and review. The guided camera's label and light checks lock the shutter, so the total alone won't show *where* time goes.
2. **Active vs wall time:** subtract time with the app in the background (a phone call, a switch to the camera app), or one interruption skews the average.
3. **Stop at the tap, not the upload:** the fridge is offline, and upload time measures the network, not the UX.
4. **Per item:** "Share Another Item" makes a sitting longer, so record the item count and report time per item as well.
5. **Abandons and friction:** leaving without submitting, validation errors, photo retakes, and edits from the review page.

**Tap logging:** logging every `Button` press is cheap (one choke point, [src/components/ui/button.tsx](src/components/ui/button.tsx)) and good for replaying a session. Tiles, chips and the nav bar are plain `Pressable`s, though, so the timings come from a handful of named events rather than from instrumenting every tap.

**Privacy:** students, so log no typed text and no photos, only event names, step numbers, food type ids, button titles and counts. Nothing is recorded unless a test session is active, so real users are unaffected. Truncate the table after the study.

## 1. Database: `supabase/migrations/20261205090000_ux_events.sql` (additive, lands on `master` first)
- Table `ux_events`, one row per event:
  - `id uuid pk` (client-generated, so a retried upload can't duplicate)
  - `user_id uuid default auth.uid()`
  - `participant text` (e.g. "P07"), `session_id uuid`, `attempt_id uuid null`
  - `name text`, `props jsonb`
  - `client_at timestamptz` (when it happened on the phone), `created_at default now()`
- RLS: `insert` for `authenticated` with check `user_id = auth.uid()`; no select, update or delete for the app. Grant `insert` to `authenticated` (CLAUDE.md table-grant rule). Index on `(participant, attempt_id, client_at)`.
- View `ux_donation_attempts`, one row per attempt:
  - participant, session_id, food type
  - started_at, submitted_at, `completed`
  - `total_s`, `active_s` (total minus background gaps)
  - `photo_s`, `labels_s`, `details_s`, `review_s`
  - items, retakes, validation_errors, review_edits, taps
- `revoke all on ux_donation_attempts from anon, authenticated`: it's for the dashboard only.
- Export: Dashboard → Table Editor → `ux_donation_attempts` or `ux_events` → Export CSV, or the SQL editor with a `where participant = 'P07'` filter. After the study, `truncate ux_events`.

## 2. Client logger: new `src/lib/study.ts`
- `startSession(participant)` / `endSession()`: keeps `{ participant, sessionId }` in local KV (`getKV` / `setKV` from `src/lib/local-db.ts`) so it survives reloads. Ending it means the next tester can't inherit the session.
- `track(name, props?)`: does nothing unless a session is active. It appends `{ id, participant, sessionId, attemptId, name, props, clientAt }` to a local queue (`study:queue` in KV), then tries `flush()`.
- `flush()`: inserts the queue in one batch and drops the rows that saved. It runs on `track`, on app foreground (the AppState pattern in [src/components/background-sync.tsx](src/components/background-sync.tsx)) and when back online. That covers the offline fridge.
- Attempt handling: `beginAttempt()` (new uuid, stored in KV so it survives a reload or draft resume) and `endAttempt()`.
- AppState `background` / `active` → `app_background` / `app_foreground` events, which feed `active_s`.

## 3. Facilitator controls: new `src/app/study.tsx` (`PageScreen` "User test")
- Participant code field, Start session / End session, and the current state ("Recording P07 · 12 events waiting to upload" with a Flush now button).
- Hidden entry point: tap the Profile wordmark/title 5 times, in [src/app/(app)/profile.tsx](src/app/(app)/profile.tsx). Register the screen in [src/app/_layout.tsx](src/app/_layout.tsx).
- While recording, show a small "● P07" pill on the Donation tab header, so the facilitator can see recording is on at a glance.

## 4. Events (named; props are ids and counts only)
| Event | Where |
|---|---|
| `donate_start` {foodTypeId, source: picks/also/search/category} → `beginAttempt()` | `donate()` in [src/app/(app)/donate.tsx](src/app/(app)/donate.tsx), also `/donate/voted` |
| `step_enter` {step 1–4, item} | step changes in [src/app/donation/new.tsx](src/app/donation/new.tsx) (`next`, `back`, `addAnother`, review) |
| `photo_taken` {kind, retake} | `capturePhoto` in donation/new.tsx |
| `validation_error` {step, fields} | `next()` when `stepErrors` returns errors |
| `share_another`, `back` {fromStep}, `review_edit` {target} | donation/new.tsx, [donation-review.tsx](src/components/donate/donation-review.tsx) |
| `donate_submit` {items} → `endAttempt()` | `confirm()` in donation/new.tsx, **at the tap** |
| `donate_abandon` {lastStep} | when the donate screen unmounts with an attempt still open (Back, nav bar) |
| `tap` {title, path} | `onPress` wrapper in `Button` (only while recording) |

## 5. Docs
- CLAUDE.md: one entry (how to start a session, export, truncate afterwards).
- `#doc/claude-plans/user-test-tracking.md`: a copy of this plan plus a short facilitator script:
  1. Open Profile and tap the title 5×.
  2. Enter the participant code and Start.
  3. Hand the phone to the tester.
  4. Take the phone back and End the session.

## Verification
- `npx tsc --noEmit`, `npx expo lint` and a web export.
- `npm run build:web` + `npx serve dist`:
  - Start a session as P01 and donate one item; repeat with a second item via Share Another.
  - Go offline in DevTools, donate again, go back online, and check that the events flush.
  - End the session, start P02 and abandon halfway.
- In the dashboard, `ux_donation_attempts` shows 3 attempts for P01 (completed, with step splits and `active_s ≤ total_s`) and 1 abandoned attempt for P02, with no mixing. Export CSV works.
- With no session active, using the app adds no rows.
