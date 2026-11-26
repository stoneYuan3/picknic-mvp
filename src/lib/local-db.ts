// On-device storage for native builds (same API as local-db.web.ts): SQLite key/value store for
// lists, drafts and the queue, and JPEG files in the document directory.
import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';

import type { DonationDraft, QueueItem } from '@/lib/donations/types';

const DRAFT_PREFIX = 'draft:';
const QUEUE_PREFIX = 'queue:';
const photoDir = new Directory(Paths.document, 'donation-photos');

export async function requestPersistentStorage(): Promise<void> {
  // Native app storage isn't evicted like browser storage
}

// ---------- key/value ----------
export async function getKV<T>(key: string): Promise<T | undefined> {
  const raw = await Storage.getItemAsync(key);
  return raw === null ? undefined : (JSON.parse(raw) as T);
}

export async function setKV(key: string, value: unknown): Promise<void> {
  await Storage.setItemAsync(key, JSON.stringify(value));
}

async function listByPrefix<T>(prefix: string): Promise<T[]> {
  const keys = (await Storage.getAllKeysAsync()).filter((key) => key.startsWith(prefix));
  const values = await Promise.all(keys.map((key) => getKV<T>(key)));
  return values.filter((value): value is Awaited<T> => value !== undefined) as T[];
}

// ---------- Open Food Facts ----------
// v3 looks products up online: delete the offline OFF database earlier variations downloaded (~14 MB)
export async function clearOffProducts(): Promise<void> {
  if ((await getKV('offVersion')) === undefined) return;
  // Exact file name earlier variations created (old 'picnic' spelling); don't rename
  await SQLite.deleteDatabaseAsync('picnic-off.db').catch(() => undefined);
  await Storage.removeItemAsync('offVersion');
}

// ---------- drafts ----------
export async function listDrafts(): Promise<DonationDraft[]> {
  const drafts = await listByPrefix<DonationDraft>(DRAFT_PREFIX);
  return drafts.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getDraft(id: string): Promise<DonationDraft | undefined> {
  return getKV<DonationDraft>(DRAFT_PREFIX + id);
}

export async function putDraft(draft: DonationDraft): Promise<void> {
  await setKV(DRAFT_PREFIX + draft.id, draft);
}

export async function deleteDraft(id: string): Promise<void> {
  await Storage.removeItemAsync(DRAFT_PREFIX + id);
}

// ---------- upload queue ----------
export async function listQueue(): Promise<QueueItem[]> {
  const items = await listByPrefix<QueueItem>(QUEUE_PREFIX);
  return items.sort((a, b) => a.queuedAt - b.queuedAt);
}

export async function putQueueItem(item: QueueItem): Promise<void> {
  await setKV(QUEUE_PREFIX + item.id, item);
}

export async function deleteQueueItem(id: string): Promise<void> {
  await Storage.removeItemAsync(QUEUE_PREFIX + id);
}

// ---------- photos (JPEG files, kept until the donation uploads) ----------
function photoFile(ref: string) {
  return new File(photoDir, `${ref}.jpg`);
}

export async function savePhoto(sourceUri: string): Promise<string> {
  if (!photoDir.exists) photoDir.create({ intermediates: true });
  const ref = randomUUID();
  new File(sourceUri).copy(photoFile(ref));
  return ref;
}

export async function getPhotoUri(ref: string): Promise<string | null> {
  const file = photoFile(ref);
  return file.exists ? file.uri : null;
}

export async function getPhotoBody(ref: string): Promise<ArrayBuffer | null> {
  const file = photoFile(ref);
  return file.exists ? file.arrayBuffer() : null;
}

export async function deletePhoto(ref: string): Promise<void> {
  const file = photoFile(ref);
  if (file.exists) file.delete();
}
