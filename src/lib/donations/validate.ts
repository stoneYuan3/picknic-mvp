// Per-step checks for the donate flow. Continue on a step needs that step's fields; Confirm needs every step,
// plus a food type (picked before the flow, so it belongs to no step).
import { isBeforeCampusToday } from '@/lib/campus-date';
import type { Step } from '@/lib/donations/steps';
import type { DonationDraft } from '@/lib/donations/types';

export type FieldKey =
  | 'foodType'
  | 'foodPhoto'
  | 'nutritionPhoto'
  | 'ingredientsPhoto'
  | 'itemName'
  | 'expiresOn'
  | 'sealed';
export type FieldErrors = Partial<Record<FieldKey, string>>;

export const STEP_FIELDS: Record<Step, FieldKey[]> = {
  1: ['foodPhoto'],
  2: ['nutritionPhoto', 'ingredientsPhoto'],
  3: ['itemName', 'expiresOn', 'sealed'],
};

const hasPhoto = (draft: DonationDraft, kind: string) => draft.photos.some((p) => p.kind === kind);

export function validateDraft(draft: DonationDraft): FieldErrors {
  const errors: FieldErrors = {};

  if (!draft.foodTypeId) errors.foodType = 'Choose a food type.';
  else if (draft.serverError?.field === 'foodType') errors.foodType = draft.serverError.message;

  if (!hasPhoto(draft, 'food')) errors.foodPhoto = 'Take a photo of the item.';
  if (!hasPhoto(draft, 'nutrition_label')) errors.nutritionPhoto = 'Take a photo of the Nutrition Facts table.';
  if (!hasPhoto(draft, 'ingredients')) errors.ingredientsPhoto = 'Take a photo of the ingredient list.';

  const title = draft.itemName.trim();
  if (title.length < 1 || title.length > 80) errors.itemName = 'Add a name (1–80 characters).';

  if (!draft.expiresOn) errors.expiresOn = 'Choose the best-before date.';
  else if (isBeforeCampusToday(draft.expiresOn)) errors.expiresOn = 'This date has passed. Use today or later.';

  // A confirmation, not data: only sealed packages are accepted (donation notes)
  if (draft.sealed === undefined) errors.sealed = 'Confirm the item is sealed.';
  else if (!draft.sealed) errors.sealed = 'Only sealed, unopened items can be donated.';

  return errors;
}

export function stepErrors(draft: DonationDraft, step: Step): FieldErrors {
  const all = validateDraft(draft);
  const errors: FieldErrors = {};
  for (const key of STEP_FIELDS[step]) if (all[key]) errors[key] = all[key];
  return errors;
}

// What the item still needs: 'foodType' first (picked in a modal), then the first incomplete step, or null when
// it's ready to submit
export function firstIncompleteStep(draft: DonationDraft): 'foodType' | Step | null {
  const all = validateDraft(draft);
  if (all.foodType) return 'foodType';
  for (const step of [1, 2, 3] as Step[]) {
    if (STEP_FIELDS[step].some((key) => all[key])) return step;
  }
  return null;
}
