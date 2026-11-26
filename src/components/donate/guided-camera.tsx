// Native: guided capture needs live frame access (a frame-processor camera), planned post-MVP.
// Until then PhotoField keeps using the system camera through expo-image-picker.

export type GuideKind = 'nutrition_label' | 'ingredients';

export type GuidedCameraProps = {
  visible: boolean;
  kind: GuideKind;
  onCaptured: (ref: string) => void;
  onCancel: () => void;
  onFallback: () => void; // camera unavailable: use the system camera instead
};

export const GUIDED_CAMERA_SUPPORTED = false;

export function requestMotionPermission(): void {}

export function GuidedCamera(_props: GuidedCameraProps) {
  return null;
}
