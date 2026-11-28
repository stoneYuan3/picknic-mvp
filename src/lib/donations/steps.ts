// The five donate steps: copy, which photo each photo step takes, and helpers to read or swap that photo.
import type { DonationDraft, PhotoKind } from '@/lib/donations/types';

export type Step = 1 | 2 | 3 | 4 | 5;
export const STEPS: Step[] = [1, 2, 3, 4, 5];

export type PhotoStepKind = 'food' | 'nutrition_label' | 'ingredients';

export const PHOTO_STEP_KIND: Partial<Record<Step, PhotoStepKind>> = {
  2: 'food',
  3: 'nutrition_label',
  4: 'ingredients',
};

export const STEP_COPY: Record<Step, { title: string; helper?: string }> = {
  1: { title: 'What type of food are you donating?' },
  2: { title: 'Photo of Item', helper: 'Take a clear photo showing the full front of the packaging.' },
  3: { title: 'Photo of Nutrition Facts', helper: 'Take a clear photo of the whole Nutrition Facts table.' },
  4: { title: 'Photo of Ingredients', helper: 'Take a clear photo of the ingredient list, including any “Contains” line.' },
  5: { title: 'Item Details', helper: 'Tell us a bit more about the item you’re donating.' },
};

export function photoOf(draft: DonationDraft, kind: PhotoKind): string | null {
  return draft.photos.find((p) => p.kind === kind)?.ref ?? null;
}

// One photo per kind in this flow: replaces any existing photo of that kind. Returns the refs it dropped so the
// caller can delete the stored files.
export function withPhoto(draft: DonationDraft, kind: PhotoKind, ref: string): { draft: DonationDraft; removed: string[] } {
  const removed = draft.photos.filter((p) => p.kind === kind && p.ref !== ref).map((p) => p.ref);
  const photos = [...draft.photos.filter((p) => p.kind !== kind), { ref, kind }];
  return { draft: { ...draft, photos }, removed };
}

// Nothing entered yet: Back from step 1 can drop it without losing anything
export function isEmptyDraft(draft: DonationDraft): boolean {
  return !draft.foodTypeId && draft.photos.length === 0 && !draft.itemName.trim() && !draft.expiresOn;
}
