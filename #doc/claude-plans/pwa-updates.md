# PWA updates reach phones without clearing data

## Context
After a deploy, installed test phones keep running the old version. The only reliable fix so far has been clearing browser data or reinstalling, which deletes the `localStorage` session. With passwordless sign-up and no log-in, that means going through sign-up again.

The cause is the service worker's update policy, not offline support:
- **No checks after startup:** the browser only checks `sw.js` when the app loads or navigates. Registering happens once, at startup ([src/app/_layout.tsx:15-20](src/app/_layout.tsx#L15-L20)), and resuming the installed app from the background never checks again.
- **Updates wait for every window to close:** `skipWaiting: false` ([scripts/pwa/generate-sw.mjs:19](scripts/pwa/generate-sw.mjs#L19)) holds a new version until every window of the app is closed. An installed PWA rarely is.
- **Nothing applies them:** no part of the app activates the waiting version or tells the user about it.

**Goal:** a new deploy reaches a phone the next time the app is opened or brought back to the foreground. Offline support stays and the session is never touched. Each piece:
- Precaching stays as it is.
- Keep `skipWaiting: false`, so the app controls when the switch happens instead of the switch landing mid-donation. Workbox's generated worker already listens for `{ type: 'SKIP_WAITING' }` messages in this mode.
- `clientsClaim: true` is already set.

## Changes

### 1. `src/lib/app-update.web.ts` (new) + `src/lib/app-update.ts` (native no-op)
This takes over registration from `_layout.tsx`.
- `registerServiceWorker()`:
  - **When it runs:** production web builds only (the current guards: not `__DEV__`, `serviceWorker` in navigator).
  - **Registration:** `register('/sw.js')`, then watch for a waiting worker in `registration.waiting` and through `updatefound` → the installing worker's `statechange` reaching `installed` while `navigator.serviceWorker.controller` exists. That last condition skips the very first install.
  - **Update checks:** `registration.update()` on every `visibilitychange` to visible, throttled to once per 60 s, and errors are ignored, because offline is normal. Registering counts as the first check (it already makes the browser fetch `sw.js`), so the first resume doesn't check twice.
- **State:** a small external store (`subscribe` / `getSnapshot`, used with `useSyncExternalStore`): `ready` (an update is waiting) and `applyRequest`, a counter that goes up at each moment the update may apply by itself:
  - the update becomes ready within 10 s of the app opening or coming to the foreground (the check starts at resume and the download takes a few seconds, so without this window an update would only apply on the resume after that), or
  - the app comes to the foreground while an update is already waiting.
- **`applyUpdate()`:** sets a `reloading` flag and posts `{ type: 'SKIP_WAITING' }` to the waiting worker. The `controllerchange` listener reloads once, and only when that flag is set: with `clientsClaim: true` the very first install fires `controllerchange` too, and must not reload.
- **`useAppUpdate()`** returns `{ ready, applyRequest, apply }`.

### 2. Applying it, in the root layout ([src/app/_layout.tsx](src/app/_layout.tsx))
- Replace `useServiceWorker()` with `registerServiceWorker()` in the same effect.
- **Applying automatically:** each time `applyRequest` goes up, apply the update straight away, unless the current route is a form where reloading would interrupt the user: `NO_AUTO_RELOAD_ROUTES` = `/donation/new`, `/food-type/new`, `/sign-up`, `/account/name` (`usePathname()`, read through `useEffectEvent`). Drafts already survive a reload, but a reload in the middle of a form is jarring. A reload at app open is a short splash.
- **Otherwise, an update bar:** a small bar, "A new version of PickNic is ready", with an **Update** button that calls `apply`.
  - Shown whenever `ready` is true and the update wasn't applied by itself (on a form, or found more than 10 s after open/resume). It stays until **Update** is tapped or the next resume applies it.
  - Shown above the app's content, under the top safe area.
  - New component `src/components/update-banner.tsx`: `primary` background with `onPrimary` (black) text, like the primary buttons, and a white Update pill with `primaryText`.

### 3. Comments and docs
- [scripts/pwa/generate-sw.mjs](scripts/pwa/generate-sw.mjs): replace "A new version applies on the next app open" with how it really works now, pointing to `src/lib/app-update.web.ts`.
- CLAUDE.md, the PWA line: updates are checked on every open and resume, and applied on the next open/resume, or by the "Update" bar while on a form. Don't clear site data to update; it deletes the session.

## What stays the same
- The `localStorage` session, the IndexedDB drafts, the upload queue and the study event queue are never touched by an update.
- The offline cold start keeps working, because the precache is unchanged.

## Follow-up: Update always reloads (2026-12-07)
On an Android phone the bar stayed up and Update did nothing: either no waiting worker was left (it had activated by itself or been replaced), so `applyUpdate()` returned silently, or `controllerchange` never reached the page. `applyUpdate()` now reloads straight away when nothing is waiting, and otherwise on whichever comes first: the worker reaching `activated`, `controllerchange`, or a 4 s timeout. The pill shows a spinner meanwhile, and a check that finds nothing waiting any more clears the bar.

## One-time caveat
Phones still on the current build don't have this code yet. For this one deploy, close the app fully, reopen it, close it and reopen it again. Don't clear data. Every deploy after that updates by itself.

## Verification
1. `npx tsc --noEmit`, `npx expo lint`.
2. Locally: `npm run build:web` + `npx serve dist`.
   - Open the app and sign in.
   - Change some visible text, rebuild into the same `dist`, then switch away from the tab and back. Expect an automatic reload into the new text, still signed in.
   - Repeat while on `/donation/new` with a draft half-filled. Expect the bar instead of a reload. Tapping **Update** reloads, the draft is still there, and the user is still signed in.
3. Leave the app in the foreground for more than 10 s, then rebuild and trigger a check (DevTools → Application → Service Workers → Update). Expect the bar, not a reload.
4. The first visit to a fresh origin doesn't reload.
5. Offline: with the network off, open and resume the app. There are no errors or reload loops, and the app works as before.
6. On a test phone with the installed PWA, after deploying to Vercel: deploy a visible change, then bring the app back to the foreground. It updates within a few seconds, still signed in.
