// Builds the submit_donation payload (frontend spec §8.4) and the Storage paths for each photo.
import { nutritionPayload } from '@/lib/donations/nutrition-state';
import type { DonationDraft, DraftPhoto } from '@/lib/donations/types';

export type PlannedPhoto = DraftPhoto & { path: string; sortOrder: number };

// {user_id}/{donation_id}/{kind}-{n}.jpg, numbered per kind in the order the donor added them
export function planPhotos(draft: DonationDraft, userId: string): PlannedPhoto[] {
  const counts: Record<string, number> = {};
  return draft.photos.map((photo) => {
    const n = (counts[photo.kind] = (counts[photo.kind] ?? 0) + 1);
    return { ...photo, path: `${userId}/${draft.id}/${photo.kind}-${n}.jpg`, sortOrder: n - 1 };
  });
}

export function buildPayload(draft: DonationDraft, photos: PlannedPhoto[]) {
  return {
    id: draft.id,
    item_name: draft.itemName.trim(),
    food_type_id: draft.foodTypeId,
    expires_on: draft.expiresOn,
    photos: photos.map((p) => ({ kind: p.kind, path: p.path, sort_order: p.sortOrder })),
    allergen_codes: draft.allergenCodes,
    nutrition_facts: nutritionPayload(draft.nutrition),
  };
}
