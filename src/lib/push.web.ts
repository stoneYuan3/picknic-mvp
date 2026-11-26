// Web Push for donation alerts ("An Item is Donated"). The server side is the notify-donation Edge Function;
// the service worker handler is public/push-sw.js.
// iOS Safari exposes PushManager only in the installed PWA (16.4+), and the service worker is registered only
// in production builds, so in `expo start` push always reports unsupported.
import { supabase } from '@/lib/supabase';

const VAPID_PUBLIC_KEY = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY ?? '';
const ASKED_KEY = 'picknic-push-asked:';

export type PushSupport = 'supported' | 'unsupported';
export type PushPermission = 'default' | 'granted' | 'denied';

export class PushError extends Error {}

export function pushSupport(): PushSupport {
  if (typeof window === 'undefined' || !VAPID_PUBLIC_KEY) return 'unsupported';
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    ? 'supported'
    : 'unsupported';
}

export function pushPermission(): PushPermission {
  return pushSupport() === 'supported' ? Notification.permission : 'default';
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

async function saveSubscription(subscription: PushSubscription): Promise<void> {
  const json = subscription.toJSON();
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: subscription.endpoint,
    p_p256dh: json.keys?.p256dh ?? null,
    p_auth: json.keys?.auth ?? null,
  });
  if (error) throw new PushError('Couldn’t turn on alerts. Check your connection and try again.');
}

export async function isPushEnabled(): Promise<boolean> {
  if (pushSupport() !== 'supported' || Notification.permission !== 'granted') return false;
  return (await currentSubscription().catch(() => null)) !== null;
}

// Call straight from a tap: iOS only shows the permission prompt when it's requested inside a user gesture,
// so requestPermission is the first thing awaited. Returns false if the user didn't allow notifications.
export async function enablePush(): Promise<boolean> {
  if (pushSupport() !== 'supported') return false;
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return false;

  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) throw new PushError('Alerts aren’t available yet. Reopen PickNic and try again.');

  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToBytes(VAPID_PUBLIC_KEY),
    }));

  try {
    await saveSubscription(subscription);
  } catch (error) {
    // Keep the device and the server in step: no saved row means no local subscription either
    await subscription.unsubscribe().catch(() => undefined);
    throw error;
  }
  return true;
}

// Stop alerts on this device. Unsubscribing locally is what matters: if the server row can't be deleted now
// (offline), the next push to it fails with 410 and the Edge Function removes it.
export async function disablePush(): Promise<void> {
  if (pushSupport() !== 'supported') return;
  const subscription = await currentSubscription().catch(() => null);
  if (!subscription) return;
  await supabase.rpc('delete_push_subscription', { p_endpoint: subscription.endpoint }).then(
    () => undefined,
    () => undefined,
  );
  await subscription.unsubscribe().catch(() => undefined);
}

// Re-save an existing subscription for the signed-in user (e.g. the server pruned it). Silent on failure.
export async function refreshPush(): Promise<void> {
  if (pushSupport() !== 'supported' || Notification.permission !== 'granted') return;
  const subscription = await currentSubscription().catch(() => null);
  if (subscription) await saveSubscription(subscription).catch(() => undefined);
}

// The first-visit prompt shows once per user per device
export function shouldAskForPush(userId: string): boolean {
  if (pushSupport() !== 'supported' || Notification.permission !== 'default') return false;
  try {
    return localStorage.getItem(ASKED_KEY + userId) === null;
  } catch {
    return false;
  }
}

export function markPushAsked(userId: string): void {
  try {
    localStorage.setItem(ASKED_KEY + userId, '1');
  } catch {
    // private mode or blocked storage: the prompt may show again, which is harmless
  }
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + '='.repeat((4 - (value.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
