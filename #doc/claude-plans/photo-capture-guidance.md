# Guided capture for nutrition-label and ingredient photos

## Context
Donors photograph the nutrition label and ingredient list in the donate form. Today "Take photo" calls `ImagePicker.launchCameraAsync` ([src/lib/photos.ts:24](src/lib/photos.ts#L24)). On the web that opens the phone's own camera app through `<input capture>`, so the app never sees the live picture and can't tell the donor that a shot is dark, blurry or washed out by glare. Bad label photos are hard for students to read. The goal is to coach the donor the way a cheque-scanning app does: run lighting, sharpness and framing checks on the live feed, then take the photo automatically once they pass. It must work offline, use no paid service, and run in iOS Safari.

## Technology (no new libraries)
- **Camera feed:** browser `getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } } })` into a `<video playsInline muted>`, written in a `.web.tsx` file. The repo already splits files by platform this way (`expiry-date-field.web.tsx`, `zxing-setup.web.ts`). `expo-camera`'s `CameraView` is not used here because it doesn't expose individual frames for analysis.
- **Frame analysis:** about 8 times a second, draw the area inside the guide frame onto a hidden 320 px-wide canvas, call `getImageData`, then run pure TypeScript checks on it:
  - **Too dark:** mean luminance below roughly 60/255.
  - **Glare:** more than roughly 4% of pixels above 245.
  - **Blurry:** variance of the Laplacian below a threshold, which shows "Hold still / move closer".

  All thresholds are named constants, and a dev-only readout shows the live values so we can tune them on real packaging.
- **Steadiness/angle:** the browser's `DeviceOrientationEvent`. On iOS, permission is requested when the donor taps "Take photo". The angle check is a **soft hint only** and never blocks capture: a label on a can or a bag held in the hand can be at any angle relative to the phone. The more useful signal is jitter (orientation changing between frames), which feeds the "Hold still" message.
- **Manual shutter, locked to the checks:** the shutter only unlocks (turns green) while every check passes; nothing is captured automatically and there's no override. A donor whose package never passes can cancel and use "From gallery" (or "Use phone camera" if camera access is refused). *(Revised from the first version, which auto-captured after 1 s.)*
- **Torch:** when the frame is too dark and the camera reports `torch` capability (Android Chrome), show a "Turn on light" button. iOS Safari doesn't support it, so the button is simply hidden there.
- **Gallery photos:** run the same analyzer once on a photo picked from the gallery and show a non-blocking warning, for example "This photo looks blurry, retake?".
- **Perspective correction (OpenCV.js/jscanify):** left out, for the reasons in the brief: a large download, and packaging is often curved.
- **Native (post-MVP):** `guided-camera.tsx` exports `GUIDED_CAMERA_SUPPORTED = false`, so iOS and Android keep the current image-picker flow. Live analysis on native later would need a frame-processor camera, and `photo-quality.ts` can be reused as-is.

Offline: everything ships in the JS bundle that the service worker already caches. No service-worker changes are needed.

## Files
**New**
- `src/lib/photo-quality.ts`: platform-agnostic pure functions `analyzeFrame(pixels, w, h) → { brightness, glareRatio, sharpness }` and `assessFrame(stats) → issue | null`, plus the threshold constants.
- `src/components/donate/guided-camera.web.tsx`: full-screen modal containing the video, a dimmed mask around the guide rectangle labelled "Fit the Nutrition Facts table here" or "Fit the ingredient list here", the status pill, the auto-capture ring, the shutter, torch and cancel buttons, and the permission/error state (same layout and wording style as [barcode-scanner.tsx](src/components/donate/barcode-scanner.tsx)). It stops the stream tracks on close.
- `src/components/donate/guided-camera.tsx`: native stub (`GUIDED_CAMERA_SUPPORTED = false`, component returns null).
- `#doc/claude-plans/photo-capture-guidance.md`: this plan, kept with the other variation plans.

**Changed**
- [src/lib/photos.ts](src/lib/photos.ts): split the resize/JPEG/`savePhoto` steps of `capturePhoto` (lines 33–46) into an exported `storePhoto(uri, width, height)` so the guided camera can reuse them, and add an optional gallery quality check (web).
- [src/components/donate/photo-field.tsx](src/components/donate/photo-field.tsx): new optional prop `guide?: 'nutrition_label' | 'ingredients'`. When it's set and supported, "Take photo" and "Retake" open `GuidedCamera` instead of `capturePhoto('camera')`, and the gallery warning is shown under the field.
- [src/components/donate/donation-form.tsx](src/components/donate/donation-form.tsx): lines 113 and 117 pass `guide="nutrition_label"` and `guide="ingredients"`. Food photos (line 109) are unchanged.
- `CLAUDE.md`: a one-line note under "Built on v3".

No database, Supabase or `app.json` changes: the camera permission strings already exist.

## Spec note
Frontend spec §5.3 doesn't define capture guidance. This is a new behaviour the user asked for, so its copy (hint wording) should be confirmed with the team and added to the spec.

## Verification
1. `npx tsc --noEmit` and `npx expo lint`.
2. `npm run build:web` + `npx serve dist`, then open it on a phone over HTTPS (for example a Vercel preview, since `getUserMedia` needs a secure context). Test on iOS Safari and Android Chrome:
   - A dark room shows "Too dark" (and the torch button on Android).
   - A glossy package under a lamp shows "Glare".
   - Moving the phone shows "Hold still".
   - The shutter stays grey and can't be tapped while any check fails.
   - It turns green on a good, steady shot; a tap saves the photo and the thumbnail appears. Nothing is captured without a tap.
   - Cancel releases the camera (the indicator light goes off).
3. Turn on airplane mode, reload the installed PWA, and confirm guided capture still works and the draft saves.
4. Pick a blurry photo from the gallery and confirm the warning appears and the photo is still accepted.
