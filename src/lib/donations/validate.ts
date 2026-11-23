// Errors that block Submit (frontend spec §7), in form order so the form can scroll to the first one.
import { isBeforeCampusToday } from '@/lib/campus-date';
import { isNutritionUntouched, validateNutrition, type NutritionValidation } from '@/lib/donations/nutrition-state';
import type { DonationDraft } from '@/lib/donations/types';

export const FIELD_ORDER = ['itemName', 'foodType', 'foodPhotos', 'expiryPhoto', 'expiresOn', 'nutrition'] as const;
export type FieldKey = (typeof FIELD_ORDER)[number];

export type DraftValidation = {
  errors: Partial<Record<FieldKey, string>>;
  nutrition: NutritionValidation;
  firstInvalid: FieldKey | null;
};

export function validateDraft(draft: DonationDraft, requireNutritions: boolean | null): DraftValidation {
  const errors: DraftValidation['errors'] = {};
  const title = draft.itemName.trim();
  if (title.length < 1 || title.length > 80) errors.itemName = 'Add a title (1–80 characters).';

  if (!draft.foodTypeId) errors.foodType = 'Choose a food type.';
  else if (draft.serverError?.field === 'foodType') errors.foodType = draft.serverError.message;

  const foodPhotos = draft.photos.filter((p) => p.kind === 'food').length;
  if (foodPhotos < 1) errors.foodPhotos = 'Add at least one photo of the food.';
  if (!draft.photos.some((p) => p.kind === 'expiry')) errors.expiryPhoto = 'Add a photo of the expiry date.';

  if (!draft.expiresOn) errors.expiresOn = 'Choose the expiry date.';
  else if (isBeforeCampusToday(draft.expiresOn)) errors.expiresOn = 'This date has passed. Use today or later.';

  const nutrition = validateNutrition(draft.nutrition);
  const untouched = isNutritionUntouched(draft.nutrition);
  if (requireNutritions && !nutrition.complete) {
    errors.nutrition = 'Nutrition facts are required for this food type.';
  } else if (!requireNutritions && !untouched && !nutrition.complete) {
    errors.nutrition = 'Finish the nutrition facts or remove them.';
  } else if (nutrition.hasValueErrors) {
    errors.nutrition = 'Fix the highlighted nutrition values.';
  }

  const firstInvalid = FIELD_ORDER.find((key) => errors[key]) ?? null;
  return { errors, nutrition, firstInvalid };
}
