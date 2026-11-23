// Offline barcode lookup against the local Open Food Facts copy (frontend spec §9.3).
import { getKV, getOffProduct } from '@/lib/local-db';
import type { OffRecord, OffVersion } from '@/lib/off/types';

export async function isLookupReady(): Promise<boolean> {
  return (await getKV<OffVersion>('offVersion')) !== undefined;
}

// UPC-A (12 digits) and EAN-13 (the same code with a leading 0) both appear in OFF, so try both forms
function candidateCodes(code: string): string[] {
  const candidates = [code];
  if (code.length === 12) candidates.push(`0${code}`);
  if (code.length === 13 && code.startsWith('0')) candidates.push(code.slice(1));
  return candidates;
}

export async function lookupBarcode(code: string): Promise<OffRecord | null> {
  for (const candidate of candidateCodes(code)) {
    const record = await getOffProduct(candidate);
    if (record) return record;
  }
  return null;
}
