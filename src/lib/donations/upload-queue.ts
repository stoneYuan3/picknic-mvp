// Offline upload queue (frontend spec §8.2–§8.3). Submitted drafts wait here until the phone is online,
// then: upload photos (upsert, so retries overwrite) -> submit_donation RPC -> clear local copies.
import { Platform } from 'react-native';

import { buildPayload, planPhotos } from '@/lib/donations/payload';
import type { DonationDraft, QueueItem } from '@/lib/donations/types';
import {
  deleteDraft,
  deletePhoto,
  deleteQueueItem,
  getPhotoBody,
  listQueue,
  putDraft,
  putQueueItem,
} from '@/lib/local-db';
import { supabase } from '@/lib/supabase';

const PHOTO_BUCKET = 'donation-photos';

// ---------- change notifications (Profile's pending list) ----------
const listeners = new Set<() => void>();
export function subscribeQueue(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function notify() {
  listeners.forEach((listener) => listener());
}

// ---------- error classification ----------
type ErrorLike = { message?: string; code?: string; hint?: string; status?: number; statusCode?: string | number };

function isOffline(): boolean {
  return Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
}

function isNetworkError(error: ErrorLike): boolean {
  return isOffline() || (!error.code && /fetch|network|timed? ?out|abort/i.test(error.message ?? ''));
}

function isAuthError(error: ErrorLike): boolean {
  const status = Number(error.status ?? error.statusCode);
  return status === 401 || error.code === 'PGRST301' || /jwt/i.test(error.message ?? '');
}

// ---------- queue operations ----------
export async function enqueueDraft(draft: DonationDraft): Promise<void> {
  await enqueueDrafts([draft]);
}

// Queue every item of a sitting first, then start one upload pass. Starting a pass per item could leave later
// items waiting for the next app open, because a running pass doesn't see items queued after it began.
export async function enqueueDrafts(drafts: DonationDraft[]): Promise<void> {
  const now = Date.now();
  for (const [i, draft] of drafts.entries()) {
    await putQueueItem({ id: draft.id, draft: { ...draft, serverError: null }, status: 'pending', message: null, queuedAt: now + i });
    await deleteDraft(draft.id);
  }
  notify();
  void processQueue();
}

// Remove a queued donation and its photos (local copies, and uploaded files when online)
export async function discardQueueItem(item: QueueItem): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (data.session) {
    const paths = planPhotos(item.draft, data.session.user.id).map((p) => p.path);
    await supabase.storage.from(PHOTO_BUCKET).remove(paths).catch(() => undefined);
  }
  await Promise.all(item.draft.photos.map((p) => deletePhoto(p.ref)));
  await deleteQueueItem(item.id);
  notify();
}

// Move a rejected item back to drafts so the donor can fix it in the form
export async function reopenQueueItem(item: QueueItem): Promise<string> {
  await putDraft({ ...item.draft, updatedAt: Date.now() });
  await deleteQueueItem(item.id);
  notify();
  return item.id;
}

type Outcome = 'done' | 'stop' | 'next';

async function uploadItem(item: QueueItem): Promise<Outcome> {
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session) return 'stop'; // login expired: the auth guard asks the donor to log in, then we retry

  const photos = planPhotos(item.draft, session.user.id);
  for (const photo of photos) {
    const body = await getPhotoBody(photo.ref);
    if (!body) {
      await putQueueItem({ ...item, status: 'needs_attention', message: 'A photo is missing. Open the draft and add it again.' });
      return 'next';
    }
    const { error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(photo.path, body, { upsert: true, contentType: 'image/jpeg' });
    if (error) {
      const err = error as ErrorLike;
      if (isNetworkError(err) || isAuthError(err)) return 'stop';
      await putQueueItem({ ...item, status: 'needs_attention', message: error.message });
      return 'next';
    }
  }

  const { error } = await supabase.rpc('submit_donation', { payload: buildPayload(item.draft, photos) });
  if (error) {
    const err = error as ErrorLike;
    if (isNetworkError(err) || isAuthError(err)) return 'stop';
    if (err.hint === 'expired') {
      await putQueueItem({ ...item, status: 'expired', message: 'This item expired before it could be uploaded.' });
    } else {
      const field = err.hint === 'food_type_missing' ? 'foodType' : null;
      await putQueueItem({
        ...item,
        status: 'needs_attention',
        message: error.message,
        draft: { ...item.draft, serverError: { field, message: error.message } },
      });
    }
    return 'next';
  }

  // Uploaded: delete the local photos and the queue entry
  await Promise.all(item.draft.photos.map((p) => deletePhoto(p.ref)));
  await deleteQueueItem(item.id);
  return 'done';
}

let processing: Promise<void> | null = null;

// Upload every pending item; safe to call often (app open, back online, "Retry now")
export function processQueue(): Promise<void> {
  processing ??= (async () => {
    try {
      for (const item of await listQueue()) {
        if (item.status !== 'pending') continue;
        const outcome = await uploadItem(item);
        notify();
        if (outcome === 'stop') break;
      }
    } finally {
      processing = null;
    }
  })();
  return processing;
}

// "Retry now" also retries items that failed for a reason the donor may have fixed (e.g. reconnecting)
export async function retryItem(item: QueueItem): Promise<void> {
  await putQueueItem({ ...item, status: 'pending', message: null });
  notify();
  await processQueue();
}
