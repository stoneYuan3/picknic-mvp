import { analyzeFrame, assessFrame, type FrameIssue } from '@/lib/photo-quality';

const ANALYSIS_WIDTH = 320;

// Web: one-off quality check of a stored photo (e.g. picked from the gallery). Never throws; null means "looks fine".
export async function checkPhotoQuality(uri: string): Promise<FrameIssue | null> {
  try {
    const image = new Image();
    image.src = uri;
    await image.decode();

    const width = Math.min(ANALYSIS_WIDTH, image.naturalWidth);
    const height = Math.max(1, Math.round((image.naturalHeight / image.naturalWidth) * width));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image, 0, 0, width, height);

    const { data } = context.getImageData(0, 0, width, height);
    return assessFrame(analyzeFrame(data, width, height));
  } catch {
    return null;
  }
}
