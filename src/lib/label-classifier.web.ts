// Web: runs the Teachable Machine label model (public/models/label-check/, precached by the service worker so it
// works offline) with TensorFlow.js. tfjs is imported lazily so it stays out of the main bundle until the donate
// flow opens. Never throws: null means "couldn't check", and callers then let the photo through.
import type { Tensor } from '@tensorflow/tfjs-core';
import type { LayersModel } from '@tensorflow/tfjs-layers';

import type { LabelScores } from '@/lib/label-check';

const MODEL_URL = '/models/label-check/model.json';
const METADATA_URL = '/models/label-check/metadata.json';

export type Region = { x: number; y: number; width: number; height: number };

type Loaded = {
  tf: typeof import('@tensorflow/tfjs-core');
  model: LayersModel;
  labels: string[];
  size: number;
  canvas: HTMLCanvasElement;
};

let loading: Promise<Loaded | null> | null = null;
let state: 'loading' | 'ready' | 'failed' = 'loading';

async function load(): Promise<Loaded | null> {
  try {
    const { tf, loadLayersModel } = await import('@/lib/label-model-runtime.web');
    if (!(await tf.setBackend('webgl').catch(() => false))) await tf.setBackend('cpu');
    await tf.ready();

    const [model, metadata] = await Promise.all([
      loadLayersModel(MODEL_URL),
      fetch(METADATA_URL).then((r) => r.json() as Promise<{ labels: string[]; imageSize?: number }>),
    ]);
    const labels = metadata.labels;
    if (!['nutrition_facts', 'ingredients', 'Other'].every((label) => labels.includes(label))) {
      throw new Error(`Unexpected model labels: ${labels.join(', ')}`);
    }

    const size = metadata.imageSize ?? 224;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;

    // Warm-up: the first predict compiles the WebGL shaders, which would otherwise stall the first real check
    tf.tidy(() => model.predict(tf.zeros([1, size, size, 3])));

    state = 'ready';
    return { tf, model, labels, size, canvas };
  } catch (error) {
    if (__DEV__) console.warn('Label model failed to load; photos will not be label-checked', error);
    state = 'failed';
    return null;
  }
}

// Start loading early (when the donate flow opens) so the model is warm by the label steps
export function preloadLabelModel(): void {
  loading ??= load();
}

export function labelModelState(): 'loading' | 'ready' | 'failed' {
  return state;
}

// Classifies the centre square of `region` in `source`, matching Teachable Machine's preprocessing:
// square crop, resize to 224, RGB scaled to [-1, 1]
export async function classifyRegion(source: CanvasImageSource, region: Region): Promise<LabelScores | null> {
  preloadLabelModel();
  const loaded = await loading;
  if (!loaded) return null;
  const { tf, model, labels, size, canvas } = loaded;

  try {
    const side = Math.min(region.width, region.height);
    const sx = region.x + (region.width - side) / 2;
    const sy = region.y + (region.height - side) / 2;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(source, sx, sy, side, side, 0, 0, size, size);

    const output = tf.tidy(() => {
      const pixels = tf.cast(tf.browser.fromPixels(canvas), 'float32');
      const input = tf.expandDims(tf.div(tf.sub(pixels, 127.5), 127.5), 0);
      return model.predict(input) as Tensor;
    });
    const probabilities = await output.data();
    output.dispose();

    const score = (label: string) => probabilities[labels.indexOf(label)] ?? 0;
    return { nutrition_facts: score('nutrition_facts'), ingredients: score('ingredients'), Other: score('Other') };
  } catch (error) {
    if (__DEV__) console.warn('Label check failed', error);
    return null;
  }
}

// One-off check of a stored photo (blob URI), e.g. one taken with the phone camera
export async function classifyStoredPhoto(uri: string): Promise<LabelScores | null> {
  try {
    const image = new Image();
    image.src = uri;
    await image.decode();
    return await classifyRegion(image, { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight });
  } catch {
    return null;
  }
}
