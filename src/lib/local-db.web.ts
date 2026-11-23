// On-device storage for the web/PWA build (IndexedDB via Dexie): cached lists, OFF products,
// donation drafts with their photo blobs, and the upload queue. Works offline.
import { Dexie, type EntityTable } from 'dexie';

import type { DonationDraft, QueueItem } from '@/lib/donations/types';
import type { OffRecord, OffVersion } from '@/lib/off/types';

type KvRow = { key: string; value: unknown };
type PhotoRow = { ref: string; blob: Blob };

const db = new Dexie('picnic') as Dexie & {
  kv: EntityTable<KvRow, 'key'>;
  offProducts: EntityTable<OffRecord, 'code'>;
  drafts: EntityTable<DonationDraft, 'id'>;
  queue: EntityTable<QueueItem, 'id'>;
  photos: EntityTable<PhotoRow, 'ref'>;
};

db.version(1).stores({
  kv: 'key',
  offProducts: 'code',
  drafts: 'id, updatedAt',
  queue: 'id, queuedAt',
  photos: 'ref',
});

// Ask the browser not to evict our data (iOS Safari otherwise may after ~7 days unused)
export async function requestPersistentStorage(): Promise<void> {
  try {
    await navigator.storage?.persist?.();
  } catch {
    // best effort
  }
}

// ---------- key/value (cached catalog, allergens, OFF version) ----------
export async function getKV<T>(key: string): Promise<T | undefined> {
  const row = await db.kv.get(key);
  return row?.value as T | undefined;
}

export async function setKV(key: string, value: unknown): Promise<void> {
  await db.kv.put({ key, value });
}

// ---------- Open Food Facts ----------
export async function replaceOffProducts(records: OffRecord[], version: OffVersion): Promise<void> {
  await db.transaction('rw', db.offProducts, db.kv, async () => {
    await db.offProducts.clear();
    await db.offProducts.bulkPut(records);
    await db.kv.put({ key: 'offVersion', value: version });
  });
}

export async function getOffProduct(code: string): Promise<OffRecord | undefined> {
  return db.offProducts.get(code);
}

// ---------- drafts ----------
export async function listDrafts(): Promise<DonationDraft[]> {
  return db.drafts.orderBy('updatedAt').reverse().toArray();
}

export async function getDraft(id: string): Promise<DonationDraft | undefined> {
  return db.drafts.get(id);
}

export async function putDraft(draft: DonationDraft): Promise<void> {
  await db.drafts.put(draft);
}

export async function deleteDraft(id: string): Promise<void> {
  await db.drafts.delete(id);
}

// ---------- upload queue ----------
export async function listQueue(): Promise<QueueItem[]> {
  return db.queue.orderBy('queuedAt').toArray();
}

export async function putQueueItem(item: QueueItem): Promise<void> {
  await db.queue.put(item);
}

export async function deleteQueueItem(id: string): Promise<void> {
  await db.queue.delete(id);
}

// ---------- photos (JPEG blobs, kept until the donation uploads) ----------
const objectUrls = new Map<string, string>();

export async function savePhoto(sourceUri: string): Promise<string> {
  const blob = await (await fetch(sourceUri)).blob();
  const ref = crypto.randomUUID();
  await db.photos.put({ ref, blob: blob.type ? blob : new Blob([blob], { type: 'image/jpeg' }) });
  return ref;
}

export async function getPhotoUri(ref: string): Promise<string | null> {
  const cached = objectUrls.get(ref);
  if (cached) return cached;
  const row = await db.photos.get(ref);
  if (!row) return null;
  const url = URL.createObjectURL(row.blob);
  objectUrls.set(ref, url);
  return url;
}

export async function getPhotoBody(ref: string): Promise<Blob | null> {
  const row = await db.photos.get(ref);
  return row?.blob ?? null;
}

export async function deletePhoto(ref: string): Promise<void> {
  const url = objectUrls.get(ref);
  if (url) URL.revokeObjectURL(url);
  objectUrls.delete(ref);
  await db.photos.delete(ref);
}
