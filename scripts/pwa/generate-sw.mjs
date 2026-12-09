// Generates the PWA service worker (dist/sw.js) after `expo export --platform web`, so the app opens offline:
// precaches the app shell (JS, CSS, fonts, icons, ZXing WebAssembly, the label-check model in public/models/) and
// caches food type icons after first use.
// Fonts live under dist/assets/node_modules/, which Workbox skips by default; without them a cold start offline
// never gets past the splash screen.
// Push and notification-click handlers come from public/push-sw.js.
// Supabase data and auth requests are never cached. A new version waits (skipWaiting: false) until the app applies it
// on the next open or resume, or from the Update bar on a form: src/lib/app-update.web.ts.
import { generateSW } from 'workbox-build';

const { count, size, warnings } = await generateSW({
  globDirectory: 'dist',
  globPatterns: ['**/*.{html,js,css,json,ttf,otf,woff,woff2,png,gif,svg,ico,wasm,bin}'], // gif: the animated mascot
  globIgnores: ['**/*_Italic.*.ttf'], // replaces the default node_modules ignore; italics are unused
  swDest: 'dist/sw.js',
  navigateFallback: '/index.html',
  maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
  cleanupOutdatedCaches: true,
  clientsClaim: true,
  skipWaiting: false,
  importScripts: ['push-sw.js'], // donation push notifications (public/push-sw.js)
  runtimeCaching: [
    {
      // Official food type icons (public bucket); safe to cache because a new photo gets a new filename
      urlPattern: ({ url }) => url.pathname.includes('/storage/v1/object/public/food-type-photos/'),
      handler: 'CacheFirst',
      options: {
        cacheName: 'food-type-photos',
        expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 90 },
        cacheableResponse: { statuses: [0, 200] },
      },
    },
    {
      // Donation photos (private bucket, signed URLs). Each signing adds a new ?token=, so the cache key drops the
      // query and keys by path: a photo seen once still shows offline, where the app requests the path unsigned.
      urlPattern: ({ url }) => url.pathname.includes('/storage/v1/object/sign/donation-photos/'),
      handler: 'CacheFirst',
      options: {
        cacheName: 'donation-photos',
        expiration: { maxEntries: 150, maxAgeSeconds: 60 * 60 * 24 * 14 },
        cacheableResponse: { statuses: [200] },
        plugins: [
          {
            // <img> requests are no-cors, so their responses are opaque (uncacheable here, and padded to ~7 MB
            // each in Chrome's quota). Storage sends Access-Control-Allow-Origin: *, so fetch them as CORS instead.
            requestWillFetch: async ({ request }) => new Request(request.url, { mode: 'cors', credentials: 'omit' }),
            cacheKeyWillBeUsed: async ({ request }) => {
              const url = new URL(request.url);
              url.search = '';
              return url.href;
            },
          },
        ],
      },
    },
  ],
});

warnings.forEach((warning) => console.warn(warning));
console.log(`Service worker: precached ${count} files (${(size / 1e6).toFixed(1)} MB) -> dist/sw.js`);
