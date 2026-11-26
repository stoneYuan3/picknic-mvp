# Deploying PickNic to Vercel (PWA)

The web build is a static single-page app with a service worker, so students can install it from the browser. `vercel.json` already tells Vercel how to build and serve it:

- **Build:** `npm ci`, then `npm run build:web`, output folder `dist/`.
- **Routing:** every path without a matching file goes to `index.html`, so refreshing `/donate` or `/profile` works.
- **Caching:**
  - `sw.js` and `manifest.json` are never cached, so updates reach phones.
  - Content-hashed bundles in `/_expo/static/` are cached for a year.
  - The ZXing barcode decoder is served as `application/wasm`.

## 1. Before the first deploy
These come from the donate-form phase and must be on the live Supabase project:

```bash
npx supabase db push --remote
npx supabase storage cp scripts/off/out/off-ca.json.gz ss:///off-data/off-ca.json.gz --remote --content-type application/gzip
npx supabase storage cp scripts/off/out/version.json ss:///off-data/version.json --remote --content-type application/json --cache-control "no-cache"
```

## 2. Create the Vercel project
1. Push the repo to GitHub.
2. Go to vercel.com → **Add New → Project**, and import the repo.
3. Set **Framework Preset** to "Other". Leave the build settings empty; `vercel.json` provides them.
4. Under **Environment Variables**, add both for **Production** and **Preview**:
   - `EXPO_PUBLIC_SUPABASE_URL` = `https://pharictfhxtvvihthmnk.supabase.co`
   - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = your `sb_publishable_…` key

   These are built into the app at build time. After changing them, **redeploy**.
5. Deploy and note the URL, e.g. `https://picknic-xxx.vercel.app`.

## 3. Point Supabase Auth at the deployment
In Supabase, go to **Authentication → URL Configuration**:
- **Site URL:** your Vercel production URL
- **Redirect URLs:** add `https://*.vercel.app/**` so preview deployments work too

## 4. Test on a phone
1. Open the URL and sign in.
2. Install it:
   - **Android (Chrome):** ⋮ menu → **Install app**
   - **iPhone (Safari):** Share → **Add to Home Screen**
3. Open PickNic from the home screen. It should be full-screen with the basket icon.
4. Check the Vote and Donate lists and their icons, the barcode scanner, and photo capture.
5. **Offline test:** after one online visit, switch on airplane mode, open the app, submit a donation, then turn the network back on. Check that it uploads and leaves **Profile → Pending uploads**.

## Notes
- **Vercel Hobby (free) plan:** meant for non-commercial projects, which fits PickNic.
- **Updates:** every push to the main branch redeploys. Installed apps pick up the new version the next time they're opened.
- **Camera access** needs HTTPS. Vercel URLs are HTTPS; a phone visiting your computer's local-network address over plain HTTP won't get the camera.
- **iPhone storage:** iPhone Safari may clear the data of a website that isn't installed after about 7 days without use. Installing it to the Home Screen avoids that.
