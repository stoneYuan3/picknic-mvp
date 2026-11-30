// The three donate steps (UI overhaul step 3, #doc/assets/new-ui-examples/donation/): copy, which photos each
// photo step takes, and helpers to read or swap a photo. The food type is picked before the flow, on the
// Donation tab; an item without one gets the food type picker in a modal instead of a step.
import type { DonationDraft, PhotoKind } from '@/lib/donations/types';

export type Step = 1 | 2 | 3;
export const STEPS: Step[] = [1, 2, 3];

export type PhotoStepKind = 'food' | 'nutrition_label' | 'ingredients';

// 1: Photo of Item; 2: Nutrition Label + Ingredients List on one screen; 3: Item Details (no photos)
export const STEP_PHOTO_KINDS: Record<Step, PhotoStepKind[]> = {
  1: ['food'],
  2: ['nutrition_label', 'ingredients'],
  3: [],
};

export const STEP_COPY: Record<Step, { title: string; helper?: string }> = {
  1: {
    title: 'Photo of Item',
    helper: 'Capture the front of your sealed item so we can verify package quality for everyone’s safety.',
  },
  2: { title: 'Labels' }, // step 2 shows one heading per label (LABEL_SECTIONS) instead
  3: { title: 'Item Details', helper: 'Tell us a bit more about the item you’re donating.' },
};

export const LABEL_SECTIONS: { kind: Exclude<PhotoStepKind, 'food'>; title: string; helper: string }[] = [
  {
    kind: 'nutrition_label',
    title: 'Nutrition Label',
    helper: 'Capture the full Nutrition Facts label clearly—make sure the text isn’t blurry or cut off.',
  },
  {
    kind: 'ingredients',
    title: 'Ingredients List',
    helper: 'Snap a close-up of the full ingredients list so students with food allergies can check every detail safely.',
  },
];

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

// Nothing entered in the flow yet (no photos, name or date): Back from step 1 can drop it without losing anything.
// The food type doesn't count: it's picked before the flow, and "Share Another Item" copies it to the next item.
export function isEmptyDraft(draft: DonationDraft): boolean {
  return draft.photos.length === 0 && !draft.itemName.trim() && !draft.expiresOn;
}
