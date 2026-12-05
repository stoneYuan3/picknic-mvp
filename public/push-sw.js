// Donation push notifications, pulled into the generated service worker (scripts/pwa/generate-sw.mjs) via
// importScripts. Payload comes from supabase/functions/notify-donation.

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }

  event.waitUntil(
    self.registration.showNotification(data.title || 'An Item is Donated', {
      body: data.body || 'Open Picknic to see what’s in the fridge.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      // Several donations syncing at once collapse into one notification per tag; "your pick was donated"
      // (tag voted-donation) isn't replaced by a later general one (tag new-donation)
      tag: data.tag || 'new-donation',
      renotify: true,
      data: { url: data.url || '/feed' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/feed', self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        await open.focus();
        if ('navigate' in open) await open.navigate(url).catch(() => undefined);
        return;
      }
      await self.clients.openWindow(url);
    }),
  );
});
