// Cheque-scanner-style quality checks for label photos (nutrition facts, ingredient list).
// Pure functions over RGBA pixels so they run on any platform; callers downscale to ~320 px wide first.

// Thresholds are first guesses: tune them on real packaging with the dev readout in the guided camera.
export const QUALITY_THRESHOLDS = {
  minBrightness: 60, // mean luminance 0–255; below this the label is too dark to read
  maxBrightness: 235, // above this the whole frame is washed out
  clippedLevel: 250, // a pixel at or above this luminance is blown out (white paper sits lower)
  maxGlareRatio: 0.05, // share of blown-out pixels that counts as glare
  minSharpness: 80, // variance of the Laplacian; below this the text is blurry
};

export type FrameStats = {
  brightness: number;
  glareRatio: number;
  sharpness: number;
};

export type FrameIssue = 'dark' | 'bright' | 'glare' | 'blurry';

export const ISSUE_HINTS: Record<FrameIssue | 'moving', string> = {
  dark: 'Too dark. Find more light',
  bright: 'Too bright. Move out of direct light',
  glare: 'Glare. Tilt the package slightly',
  blurry: 'Blurry. Hold still, or move back a little',
  moving: 'Hold still',
};

// rgba: 4 bytes per pixel, row by row (canvas ImageData layout)
export function analyzeFrame(rgba: ArrayLike<number>, width: number, height: number): FrameStats {
  const count = width * height;
  const gray = new Float32Array(count);
  let sum = 0;
  let clipped = 0;

  for (let i = 0; i < count; i++) {
    const o = i * 4;
    const y = 0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2];
    gray[i] = y;
    sum += y;
    if (y >= QUALITY_THRESHOLDS.clippedLevel) clipped++;
  }

  // Variance of the 4-neighbour Laplacian over interior pixels: edges (text) give high values, blur flattens them
  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - width] - gray[i + width];
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount++;
    }
  }
  const lapMean = lapCount ? lapSum / lapCount : 0;
  const sharpness = lapCount ? lapSqSum / lapCount - lapMean * lapMean : 0;

  return {
    brightness: count ? sum / count : 0,
    glareRatio: count ? clipped / count : 0,
    sharpness,
  };
}

// The most important problem first, or null when the frame is good enough
export function assessFrame(stats: FrameStats): FrameIssue | null {
  const t = QUALITY_THRESHOLDS;
  if (stats.brightness < t.minBrightness) return 'dark';
  if (stats.brightness > t.maxBrightness) return 'bright';
  if (stats.glareRatio > t.maxGlareRatio) return 'glare';
  if (stats.sharpness < t.minSharpness) return 'blurry';
  return null;
}
