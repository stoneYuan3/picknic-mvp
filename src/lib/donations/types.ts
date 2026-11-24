import type { NutrientInputs, ServingUnit } from '@/lib/nutrition';
import type { OffRecord } from '@/lib/off/types';

export type PhotoKind = 'food' | 'nutrition_label' | 'expiry';

export type DraftPhoto = {
  ref: string; // key of the stored JPEG in local-db (blob on web, file on native)
  kind: PhotoKind;
};

export type NutritionMode = 'empty' | 'manual' | 'autofilled';

export type NutritionDraft = {
  mode: NutritionMode;
  barcode: string | null;
  // Manual-state note after a scan (spec §6.3)
  notice: 'no_match' | 'not_ready' | null;
  // Auto-filled: the OFF record and the values first shown, to detect donor edits per field
  off: OffRecord | null;
  initialValues: NutrientInputs;
  // Manual serving block
  measure: string;
  amount: string;
  unit: ServingUnit | null;
  // Values as typed, in form units: per serving, or per 100 g/mL for an auto-filled record without a serving
  values: NutrientInputs;
};

export type DonationDraft = {
  id: string; // donation id, created when the form opens (crypto.randomUUID)
  itemName: string;
  foodTypeId: string | null;
  expiresOn: string | null; // YYYY-MM-DD
  allergenCodes: string[];
  allergensFromOff?: boolean; // some chips were pre-selected by a barcode scan (UI notice only, not uploaded)
  photos: DraftPhoto[];
  nutrition: NutritionDraft;
  // Set when a queued upload was rejected and the draft reopened (spec §8.3)
  serverError: { field: 'foodType' | null; message: string } | null;
  updatedAt: number;
};

// pending: waiting to upload; expired: rejected because the expiry date passed (offer Delete);
// needs_attention: rejected by another server check (reopen the draft to fix it)
export type QueueStatus = 'pending' | 'expired' | 'needs_attention';

export type QueueItem = {
  id: string; // same as draft.id
  draft: DonationDraft;
  status: QueueStatus;
  message: string | null; // last failure shown to the donor
  queuedAt: number;
};

export function emptyNutrition(): NutritionDraft {
  return {
    mode: 'empty',
    barcode: null,
    notice: null,
    off: null,
    initialValues: {},
    measure: '',
    amount: '',
    unit: null,
    values: {},
  };
}
