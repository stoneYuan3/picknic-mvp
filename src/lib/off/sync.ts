// Downloads the Open Food Facts file into on-device storage (frontend spec §9.2):
// compare version.json with the stored version and re-download only when it changed.
import { gunzipSync, strFromU8 } from 'fflate';
import { Platform } from 'react-native';

import { getKV, replaceOffProducts } from '@/lib/local-db';
import { rowToRecord, type OffFile, type OffVersion } from '@/lib/off/types';
import { supabase } from '@/lib/supabase';

const BUCKET = 'off-data';

function publicUrl(path: string) {
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// The spec asks to download on Wi-Fi; browsers that report a cellular or data-saver connection skip it
function onMeteredConnection(): boolean {
  if (Platform.OS !== 'web') return false;
  const connection = (navigator as Navigator & { connection?: { type?: string; saveData?: boolean } }).connection;
  return connection?.type === 'cellular' || connection?.saveData === true;
}

let running: Promise<void> | null = null;

// Safe to call often (app start, back online); runs at most once at a time and fails quietly offline
export function syncOffData(): Promise<void> {
  running ??= doSync().finally(() => {
    running = null;
  });
  return running;
}

async function doSync(): Promise<void> {
  if (onMeteredConnection()) return;
  try {
    const versionRes = await fetch(publicUrl('version.json'), { cache: 'no-store' });
    if (!versionRes.ok) return; // file not published yet
    const remote = (await versionRes.json()) as OffVersion;
    const local = await getKV<OffVersion>('offVersion');
    if (local?.version === remote.version) return;

    const dataRes = await fetch(publicUrl('off-ca.json.gz'), { cache: 'no-store' });
    if (!dataRes.ok) return;
    const compressed = new Uint8Array(await dataRes.arrayBuffer());
    const file = JSON.parse(strFromU8(gunzipSync(compressed))) as OffFile;
    const records = file.rows.map((row) => rowToRecord(file.fields, row));
    await replaceOffProducts(records, remote);
  } catch {
    // Offline or interrupted: keep the current copy and try again next time
  }
}
