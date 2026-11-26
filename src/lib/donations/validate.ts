// Errors that block Submit, in form order so the form can scroll to the first one.
import { isValidGtin } from '@/lib/barcode';
import { isBeforeCampusToday } from '@/lib/campus-date';
import type { DonationDraft } from '@/lib/donations/types';

export const FIELD_ORDER = ['itemName', 'foodType', 'foodPhotos', 'expiresOn', 'barcode'] as const;
export type FieldKey = (typeof FIELD_ORDER)[number];

export type DraftValidation = {
  errors: Partial<Record<FieldKey, string>>;
  firstInvalid: FieldKey | null;
};

export function validateDraft(draft: DonationDraft): DraftValidation {
  const errors: DraftValidation['errors'] = {};
  const title = draft.itemName.trim();
  if (title.length < 1 || title.length > 80) errors.itemName = 'Add a title (1–80 characters).';

  if (!draft.foodTypeId) errors.foodType = 'Choose a food type.';
  else if (draft.serverError?.field === 'foodType') errors.foodType = draft.serverError.message;

  const foodPhotos = draft.photos.filter((p) => p.kind === 'food').length;
  if (foodPhotos < 1) errors.foodPhotos = 'Add at least one photo of the food.';

  if (!draft.expiresOn) errors.expiresOn = 'Choose the expiry date.';
  else if (isBeforeCampusToday(draft.expiresOn)) errors.expiresOn = 'This date has passed. Use today or later.';

  // Optional, but a typed code must be a real barcode (the check digit catches most typos)
  const barcode = draft.barcode ?? '';
  if (barcode && !isValidGtin(barcode)) errors.barcode = 'Check the barcode – it should be the 8, 12 or 13 digits under the bars.';

  const firstInvalid = FIELD_ORDER.find((key) => errors[key]) ?? null;
  return { errors, firstInvalid };
}
