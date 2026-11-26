import type { FrameIssue } from '@/lib/photo-quality';

// Native: no pixel access without a frame-processor camera yet (post-MVP), so gallery photos aren't checked
export async function checkPhotoQuality(_uri: string): Promise<FrameIssue | null> {
  return null;
}
