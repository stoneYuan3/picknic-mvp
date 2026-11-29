# On-device label check (Teachable Machine) for the Nutrition Facts and Ingredients photos

## Context
Steps 3 and 4 of the donate flow ask for a **required** Nutrition Facts photo and a **required** Ingredients photo. Students depend on these photos for allergy checks, because the barcode and PickNic Summary were dropped from the flow. The guided camera ([guided-camera.web.tsx](src/components/donate/guided-camera.web.tsx)) already locks the shutter until light, glare, sharpness and steadiness all pass. Nothing checks that the camera is actually pointed at a label.

The team trained a Teachable Machine image model, saved in `../tm-my-image-model/`:
- `model.json` holds a Keras-layers MobileNet (tfjs 1.7.4 export). `weights.bin` is 2.2 MB.
- `metadata.json` holds the labels `["nutrition_facts", "ingredients", "Other"]` and `imageSize: 224`.
- `tensorflow.js` is only the sample webcam page. We don't ship it.

Donating must work fully offline, so the model runs **on the device** and is precached by the service worker.

Decided with the user:
- **`Other` blocks.** In the guided camera the shutter stays locked with "This doesn't look like a Nutrition Facts table" or "…an ingredient list". This follows the existing "shutter only unlocks while every check passes, no override" rule. With the system-camera fallback, the photo is discarded and the donor is asked to retake it.
- **A swapped label only gets a hint**, for example an ingredient list on the Nutrition Facts step. It shows on the tip line and never locks the shutter, because Canadian packages often print both on one panel.
- **Fail-open (my default):** if the model can't load or inference throws, the label check is skipped and only the existing quality checks apply. Native builds skip it too, until a native model exists. A broken model must never stop a donation.

## Approach

### 1. Runtime: modular TensorFlow.js 4, not `@teachablemachine/image`
`@teachablemachine/image` pins tfjs 1.x and is unmaintained. We load the exported model directly:
- `npx expo install @tensorflow/tfjs-core @tensorflow/tfjs-layers @tensorflow/tfjs-backend-webgl @tensorflow/tfjs-backend-cpu`
- `tf.loadLayersModel('/models/label-check/model.json')`. The backend is WebGL, with CPU as the fallback. WebGL works in iOS Safari.
- Preprocessing must match Teachable Machine's or accuracy drops:
  1. Center-crop to a square and resize to 224×224 on a canvas.
  2. Convert with `tf.browser.fromPixels(canvas).toFloat()`, normalize with `(x − 127.5) / 127.5`, and reshape to `[1, 224, 224, 3]`.
  3. Run `model.predict` inside `tf.tidy`. The softmax order follows `metadata.labels`, which are read at load time, so retraining means replacing the three files and nothing else.
- tfjs is loaded with **`import()`** from the `.web.ts` module only, so the native bundle never includes it and the web main bundle stays small. The service worker's `**/*.js` glob precaches the split chunk.
- **Bundling (confirmed):** four separate `import()` calls let Metro hoist tfjs-core into the eagerly loaded `__common` chunk, so all of tfjs is re-exported from `src/lib/label-model-runtime.web.ts` and imported once; it builds as a single lazy `label-model-runtime-*.js` chunk (~2.1 MB).
- *(Original note)* **First implementation step is a spike:** confirm that Metro bundles tfjs for web and that `npm run build:web` emits the chunk. If Metro won't split it, the fallback is a static import inside the same `.web.ts`. That adds about 1 MB to the main bundle but behaves the same offline.

### 2. Files

**New: `public/models/label-check/`** holds `model.json`, `weights.bin` and `metadata.json`, copied from `tm-my-image-model/`. They're committed so the Vercel build has them, and served at `/models/label-check/…`. This is the same approach as `public/push-sw.js`.

**New: [src/lib/label-check.ts](src/lib/label-check.ts)** is pure and platform-agnostic, like [photo-quality.ts](src/lib/photo-quality.ts):
- `LABEL_THRESHOLDS = { reject: 0.9, mismatch: 0.6 }`. These are first guesses, tuned with the dev readout. `reject` was raised from 0.6 to 0.9 so only confident "Other" calls block.
- `type LabelScores = { nutrition_facts: number; ingredients: number; Other: number }`.
- `type LabelVerdict = 'ok' | 'mismatch' | 'not_label'`.
- `judgeLabel(scores, expected: GuideKind)`:
  - `not_label` when `Other` is the top class and its score is at least `reject`
  - `mismatch` when the other label class is on top and its score is at least `mismatch`
  - `ok` otherwise
- `averageScores(list)` smooths the last 3 predictions so a single frame doesn't make the shutter flicker.
- The hint copy for both verdicts and both kinds, in the same style as `ISSUE_HINTS`.

**New: [src/lib/label-classifier.web.ts](src/lib/label-classifier.web.ts)**
- `preloadLabelModel(): void` imports tfjs lazily, sets the backend (`webgl`, falling back to `cpu`), loads the model and `metadata.json`, and runs one warm-up predict on zeros so the first real check doesn't wait for shader compilation. The promise is memoized, and a failure resolves to `null`.
- `labelModelState(): 'loading' | 'ready' | 'failed'` lets the camera know whether to wait or skip.
- `classifyRegion(source: CanvasImageSource, rect)` takes the center square of `rect`, resizes it to 224, and resolves `LabelScores`. It resolves `null` on any error.
- `classifyStoredPhoto(uri)` decodes a stored JPEG (blob URI) with `new Image()` and `decode()`, then calls `classifyRegion` on the whole image. This is the same decode pattern as [photo-check.web.ts](src/lib/photo-check.web.ts).

**New: [src/lib/label-classifier.ts](src/lib/label-classifier.ts)** is the native stub. Preload does nothing, the state is `'failed'`, and the classifiers resolve `null`. It follows the existing `.ts` / `.web.ts` split, like `guided-camera.tsx`. Native support comes post-MVP: Teachable Machine can export the same training as TFLite, which `react-native-fast-tflite` can run in a dev build. No code is written for that now.

**Edit: [src/components/donate/guided-camera.web.tsx](src/components/donate/guided-camera.web.tsx)**
- Add a **second, slower loop**. Each run waits for the previous inference to finish and starts at most every 400 ms. A run is skipped while capturing.
- The loop crops the **guide frame** with the existing `frameInVideo(video, frame)` (line 313), calls `classifyRegion`, keeps the last 3 scores and stores `judgeLabel(averageScores(...), kind)` in a `labelRef` and in state.
- Extend `Issue` (line 33) with `'not_label'` and `'checking'`.
- In the existing tick (line 152), quality issues come first: `assessFrame(...) ?? (moving ? 'moving' : null) ?? labelIssue`. The label issue is:
  - `'checking'` while the model is `loading` or no score exists yet
  - `'not_label'` when the verdict is `not_label`
  - `null` when the verdict is `ok` or `mismatch`, or the model is `failed` (fail-open)
- `'checking'` is time-boxed. If no score arrives within about 3 s of the frame passing the quality checks, the label check is treated as failed for this session, so a slow CPU-only phone isn't locked out.
- `message` (line 205) shows the label hints. The `mismatch` hint goes in the existing `tip` line (lines 235–239) and replaces the tilt tip while it applies.
- The `__DEV__` readout (line 270) adds `nf 0.82 · ing 0.10 · other 0.08` for threshold tuning.
- Update the stale header comment (line 62–63): the "From gallery" escape route no longer exists. Cancel and the phone-camera fallback are the escape routes now.

**Edit: [src/components/donate/photo-step.tsx](src/components/donate/photo-step.tsx)**: the fallback path. `systemCamera()` (line 316) is used on web when `getUserMedia` is denied or unavailable, and on native.
- For `nutrition_label` and `ingredients`, run `classifyStoredPhoto(await getPhotoUri(ref))` (`getPhotoUri` comes from `@/lib/local-db`) after `capturePhoto('camera')`.
- If `judgeLabel` returns `not_label`, call `deletePhoto(ref)`, skip `onCapture`, and set `captureError` to the blocking hint plus "Please retake it."
- If it returns `mismatch`, call `onCapture` and show the soft hint beneath the photo.
- If the result is `null` (native, or model failed), call `onCapture` as today.
- While it runs, the existing busy spinner shows.
- Because [edit-step-modal.tsx](src/components/donate/edit-step-modal.tsx) and [donation/new.tsx](src/app/donation/new.tsx) both render `PhotoStep`, the review-page retakes are covered with no extra code.

**Edit: [src/app/donation/new.tsx](src/app/donation/new.tsx)**: call `preloadLabelModel()` in a mount effect. The model loads while the donor works through steps 1 and 2, so it's warm by step 3.

**Edit: [scripts/pwa/generate-sw.mjs](scripts/pwa/generate-sw.mjs)**
- Line 669: add `bin` to `globPatterns`, so `weights.bin` is precached and the check works on a cold offline start. The existing 8 MB per-file limit already covers it.
- Header comment: list the label model.

**Docs**
- `#doc/claude-plans/label-check.md`: this plan, kept with the other plans.
- CLAUDE.md "Current phase": one line under the guided-capture bullet.
- Flag the new blocking behaviour to the team for the Frontend Spec (§5.3).

### Not changed
No database, payload or upload-queue change, because the check is client-only and nothing about it is stored. The item photo (step 2) is never classified. The unused `checkPhotoQuality` in `photo-check*.ts` is left alone.

Work on a new branch `label-check` from `master`, because the guided camera and step flow now live there.

## Verification
1. Run `npx tsc --noEmit` and `npx expo lint`.
2. Run `npm run build:web` and check:
   - `dist/models/label-check/weights.bin` exists.
   - The service-worker log shows the precache grew by about 2.2 MB plus the tfjs chunk.
   - Then run `npx serve dist`.
3. Open the app online once, then switch to DevTools **Offline** (or airplane mode on a phone) and reload. On the Nutrition Facts step:
   - A real Nutrition Facts table unlocks the shutter (green) once it's sharp and well lit.
   - A desk, a hand or the front of a package keeps the shutter locked with "doesn't look like a Nutrition Facts table".
   - An ingredient list unlocks the shutter with the mismatch tip.
   - Run the same three cases on the Ingredients step.
   - The item photo on step 2 is unaffected.
4. Fail-open: delete `dist/models/label-check/model.json`, then reload. The guided camera behaves as before, with only the quality checks.
5. Fallback path: deny camera permission, then use "Use phone camera" and photograph a desk. The photo is rejected with the retake message, and the draft has no photo for that step.
6. Test on an iPhone in Safari (installed PWA) with airplane mode on: the first verdict arrives within about 1 s of opening step 3, and the camera stays smooth.
7. **Threshold calibration:** with the `__DEV__` readout, scan about 20 real labels from the campus fridge, including bilingual, curved, glossy and small-print packages, plus about 20 non-labels. Set `LABEL_THRESHOLDS.reject` so that **no real label is blocked**, because there's no override. If some labels still score as `Other`, retrain in Teachable Machine with more varied photos taken **through the guided frame**, which is the crop the model sees, then replace the files in `public/models/label-check/`.
