// Is the photo really a Nutrition Facts table or an ingredient list? Verdicts from the on-device label model
// (Teachable Machine, public/models/label-check/). Pure functions, so they run on any platform.
import type { PhotoStepKind } from '@/lib/donations/steps';

// First guesses: tune them on real packaging with the dev readout in the guided camera. A wrong "not a label"
// blocks the donor (there's no override), so keep `reject` high enough that no real label is refused.
export const LABEL_THRESHOLDS = {
  reject: 0.8, // "Other" score at or above this (and on top) blocks the photo; high, so only confident calls block
  mismatch: 0.6, // the other label type's score at or above this (and on top) shows a soft hint
};

export const SMOOTHING_WINDOW = 3; // predictions averaged, so one odd frame doesn't flicker the shutter

export type LabelScores = { nutrition_facts: number; ingredients: number; Other: number };

export type LabelVerdict = 'ok' | 'mismatch' | 'not_label';

export type LabelKind = Exclude<PhotoStepKind, 'food'>;

// Blocking: the shutter stays locked (guided camera) or the photo is discarded (phone camera)
export const NOT_LABEL_HINTS: Record<LabelKind, string> = {
  nutrition_label: 'This doesn’t look like a Nutrition Facts table',
  ingredients: 'This doesn’t look like an ingredient list',
};

// Soft: many packages print both on one panel, so a swap is allowed
export const MISMATCH_HINTS: Record<LabelKind, string> = {
  nutrition_label: 'This looks like the ingredient list. That’s fine if the Nutrition Facts table is in the photo too',
  ingredients: 'This looks like the Nutrition Facts table. That’s fine if the ingredient list is in the photo too',
};

export function judgeLabel(scores: LabelScores, expected: LabelKind): LabelVerdict {
  const other = expected === 'nutrition_label' ? 'ingredients' : 'nutrition_facts';
  const top = Math.max(scores.nutrition_facts, scores.ingredients, scores.Other);
  if (scores.Other === top && scores.Other >= LABEL_THRESHOLDS.reject) return 'not_label';
  if (scores[other] === top && scores[other] >= LABEL_THRESHOLDS.mismatch) return 'mismatch';
  return 'ok';
}

export function averageScores(list: LabelScores[]): LabelScores {
  const n = list.length || 1;
  const sum = (key: keyof LabelScores) => list.reduce((total, s) => total + s[key], 0) / n;
  return { nutrition_facts: sum('nutrition_facts'), ingredients: sum('ingredients'), Other: sum('Other') };
}
