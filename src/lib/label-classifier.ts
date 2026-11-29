// Native: no label model yet (post-MVP: Teachable Machine's TFLite export run by a native TFLite module).
// Every classifier resolves null, so photos aren't label-checked; see label-classifier.web.ts.
import type { LabelScores } from '@/lib/label-check';

export type Region = { x: number; y: number; width: number; height: number };

export function preloadLabelModel(): void {}

export function labelModelState(): 'loading' | 'ready' | 'failed' {
  return 'failed';
}

export async function classifyRegion(_source: unknown, _region: Region): Promise<LabelScores | null> {
  return null;
}

export async function classifyStoredPhoto(_uri: string): Promise<LabelScores | null> {
  return null;
}
