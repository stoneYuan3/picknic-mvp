import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { analyzeFrame, assessFrame, ISSUE_HINTS, type FrameIssue, type FrameStats } from '@/lib/photo-quality';
import { storePhoto } from '@/lib/photos';

export type GuideKind = 'nutrition_label' | 'ingredients';

export type GuidedCameraProps = {
  visible: boolean;
  kind: GuideKind;
  onCaptured: (ref: string) => void;
  onCancel: () => void;
  onFallback: () => void; // camera unavailable: use the system camera instead
};

export const GUIDED_CAMERA_SUPPORTED = true;

const ANALYSIS_WIDTH = 320;
const TICK_MS = 125; // ~8 checks a second
const HOLD_MS = 1000; // all checks must pass this long before auto-capture
const TAKE_ANYWAY_MS = 8000; // after this, invite a manual shot so a donation is never blocked
const MOVING_DEGREES = 3; // orientation change between ticks that counts as moving

const GUIDES: Record<GuideKind, { label: string; aspect: number }> = {
  nutrition_label: { label: 'Fit the Nutrition Facts table here', aspect: 3 / 4 },
  ingredients: { label: 'Fit the ingredient list here', aspect: 4 / 3 },
};

type Issue = FrameIssue | 'moving';
type Status = 'starting' | 'live' | 'saving' | 'denied' | 'unavailable';

// Latest device orientation, shared by the listener and the analysis loop
const orientation = { beta: null as number | null, gamma: null as number | null };

function onOrientation(event: DeviceOrientationEvent) {
  orientation.beta = event.beta;
  orientation.gamma = event.gamma;
}

// iOS Safari only reports orientation after permission, which must be asked from a tap. Call this from the
// "Take photo" press handler, before anything is awaited. Never throws; capture works without motion data.
export function requestMotionPermission(): void {
  const request = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
    .requestPermission;
  if (typeof request === 'function') request().catch(() => {});
}

// Soft hint only: the label may be on a curved can or a hand-held bag, so tilt never blocks capture
function tiltHint(beta: number | null, gamma: number | null): string | null {
  if (beta === null || gamma === null) return null;
  const flat = Math.abs(beta) < 25; // phone held over a package lying on a table
  const upright = Math.abs(beta - 90) < 25; // phone held facing a standing package
  if (flat && (Math.abs(beta) > 10 || Math.abs(gamma) > 10)) return 'Tip: hold the phone level over the label';
  if (upright && Math.abs(gamma) > 10) return 'Tip: hold the phone straight';
  return null;
}

// Full-screen camera that coaches the donor (light, glare, focus, steadiness) and takes the photo
// automatically once the label inside the frame looks readable.
export function GuidedCamera({ visible, kind, onCaptured, onCancel, onFallback }: GuidedCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const capturingRef = useRef(false);

  // PhotoField mounts this fresh for every shot, so state starts clean each time
  const [status, setStatus] = useState<Status>(() => (cameraAvailable() ? 'starting' : 'unavailable'));
  const [issue, setIssue] = useState<Issue | null>(null);
  const [progress, setProgress] = useState(0); // 0–1 towards auto-capture
  const [tip, setTip] = useState<string | null>(null);
  const [takeAnyway, setTakeAnyway] = useState(false);
  const [torch, setTorch] = useState<{ supported: boolean; on: boolean }>({ supported: false, on: false });
  const [stats, setStats] = useState<FrameStats | null>(null);
  const [saveError, setSaveError] = useState(false);

  const guide = GUIDES[kind];

  // The analysis loop calls the latest capture (and so the latest onCaptured) through this ref
  const captureRef = useRef(capture);
  useEffect(() => {
    captureRef.current = capture;
  });

  // Open the camera while visible; stop every track on close so the camera light goes off
  useEffect(() => {
    if (!visible || !cameraAvailable()) return;
    let cancelled = false;
    const video = videoRef.current;

    navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      })
      .then(async (stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }
        const track = stream.getVideoTracks()[0];
        const capabilities = (track?.getCapabilities?.() ?? {}) as { torch?: boolean };
        setTorch({ supported: capabilities.torch === true, on: false });
        setStatus('live');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStatus(error instanceof DOMException && error.name === 'NotAllowedError' ? 'denied' : 'unavailable');
      });

    window.addEventListener('deviceorientation', onOrientation);

    return () => {
      cancelled = true;
      window.removeEventListener('deviceorientation', onOrientation);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (video) video.srcObject = null;
    };
  }, [visible]);

  // Analysis loop: crop the guide frame from the video, downscale, check, and auto-capture after a steady pass
  useEffect(() => {
    if (!visible || status !== 'live') return;

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const openedAt = Date.now();
    let passingSince: number | null = null;
    let lastBeta = orientation.beta;
    let lastGamma = orientation.gamma;

    const timer = setInterval(() => {
      const video = videoRef.current;
      const frame = frameRef.current;
      if (!context || !video || !frame || !video.videoWidth || capturingRef.current) return;

      const source = frameInVideo(video, frame);
      if (!source) return;
      canvas.width = ANALYSIS_WIDTH;
      canvas.height = Math.max(1, Math.round((source.height / source.width) * ANALYSIS_WIDTH));
      context.drawImage(video, source.x, source.y, source.width, source.height, 0, 0, canvas.width, canvas.height);
      const frameStats = analyzeFrame(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);

      const { beta, gamma } = orientation;
      const moving =
        beta !== null && gamma !== null && lastBeta !== null && lastGamma !== null &&
        Math.max(Math.abs(beta - lastBeta), Math.abs(gamma - lastGamma)) > MOVING_DEGREES;
      lastBeta = beta;
      lastGamma = gamma;

      const next: Issue | null = assessFrame(frameStats) ?? (moving ? 'moving' : null);
      const now = Date.now();
      if (next) passingSince = null;
      else passingSince ??= now;
      const held = passingSince === null ? 0 : Math.min(1, (now - passingSince) / HOLD_MS);

      setIssue(next);
      setProgress(held);
      setTip(tiltHint(beta, gamma));
      setTakeAnyway(now - openedAt > TAKE_ANYWAY_MS);
      if (__DEV__) setStats(frameStats);

      if (held >= 1) void captureRef.current();
    }, TICK_MS);

    return () => clearInterval(timer);
  }, [visible, status]);

  async function capture() {
    const video = videoRef.current;
    if (capturingRef.current || !video || !video.videoWidth) return;
    capturingRef.current = true;
    setStatus('saving');
    setSaveError(false);

    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d')?.drawImage(video, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (!blob) throw new Error('Could not encode the photo');

      const url = URL.createObjectURL(blob);
      try {
        const ref = await storePhoto(url, canvas.width, canvas.height);
        onCaptured(ref);
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      capturingRef.current = false;
      setSaveError(true);
      setStatus('live');
    }
  }

  async function toggleTorch() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const on = !torch.on;
    try {
      await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
      setTorch({ supported: true, on });
    } catch {
      setTorch({ supported: false, on: false });
    }
  }

  const ready = status === 'live' || status === 'saving';
  const message =
    status === 'saving'
      ? 'Saving photo…'
      : saveError
        ? 'Couldn’t save that photo. Please try again.'
        : issue
          ? ISSUE_HINTS[issue]
          : progress > 0
            ? 'Looks good. Hold still…'
            : 'Line up the label inside the frame';
  const good = ready && !issue && progress > 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <View style={styles.container}>
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
        />

        <SafeAreaView style={styles.overlay}>
          <View style={styles.top}>
            <View style={styles.pill} accessibilityLiveRegion="polite">
              <ThemedText type="smallBold" style={styles.lightText}>
                {ready ? message : status === 'starting' ? 'Starting camera…' : ' '}
              </ThemedText>
              {ready ? (
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
                </View>
              ) : null}
            </View>
            {ready && tip ? (
              <ThemedText type="small" style={styles.lightText}>
                {tip}
              </ThemedText>
            ) : null}
          </View>

          {status === 'denied' || status === 'unavailable' ? (
            <View style={styles.permission}>
              <ThemedText style={[styles.lightText, styles.center]}>
                {status === 'denied'
                  ? 'PickNic needs camera access to guide your photo. Allow the camera in your browser settings, or use your phone’s camera instead.'
                  : 'The guided camera isn’t available here. You can still use your phone’s camera.'}
              </ThemedText>
              <Button title="Use phone camera" onPress={onFallback} />
            </View>
          ) : (
            <View style={styles.frameArea}>
              <div
                ref={frameRef}
                style={{
                  width: '82%',
                  maxWidth: 380,
                  maxHeight: '100%',
                  aspectRatio: String(guide.aspect),
                  border: `3px solid ${good ? '#8FD1A5' : '#FFFFFF'}`,
                  borderRadius: 14,
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.45)',
                  boxSizing: 'border-box',
                  transition: 'border-color 150ms',
                }}
              />
              <ThemedText type="smallBold" style={[styles.lightText, styles.center]}>
                {guide.label}
              </ThemedText>
              {__DEV__ && stats ? (
                <ThemedText type="small" style={styles.lightText}>
                  {`light ${stats.brightness.toFixed(0)} · glare ${(stats.glareRatio * 100).toFixed(1)}% · sharp ${stats.sharpness.toFixed(0)}`}
                </ThemedText>
              ) : null}
            </View>
          )}

          <View style={styles.actions}>
            {ready ? (
              <View style={styles.shutterRow}>
                {torch.supported && (issue === 'dark' || torch.on) ? (
                  <Button title={torch.on ? 'Light off' : 'Turn on light'} variant="secondary" onPress={toggleTorch} />
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Take photo"
                  disabled={status === 'saving'}
                  onPress={() => void capture()}
                  style={({ pressed }) => [styles.shutter, (pressed || status === 'saving') && styles.dimmed]}>
                  <View style={styles.shutterInner} />
                </Pressable>
              </View>
            ) : null}
            {ready && takeAnyway && issue ? (
              <ThemedText type="small" style={[styles.lightText, styles.center]}>
                Can’t get it right? Tap the button to take the photo anyway.
              </ThemedText>
            ) : null}
            <Button title="Cancel" variant="secondary" onPress={onCancel} />
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

// getUserMedia is missing on insecure origins (plain http on a LAN) and very old browsers
function cameraAvailable(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';
}

// Maps the on-screen guide frame to source pixels in the video, which is scaled with object-fit: cover
function frameInVideo(video: HTMLVideoElement, frame: HTMLDivElement) {
  const box = video.getBoundingClientRect();
  const rect = frame.getBoundingClientRect();
  const scale = Math.max(box.width / video.videoWidth, box.height / video.videoHeight);
  if (!scale || !Number.isFinite(scale)) return null;
  const offsetX = (box.width - video.videoWidth * scale) / 2;
  const offsetY = (box.height - video.videoHeight * scale) / 2;

  const x = Math.max(0, (rect.left - box.left - offsetX) / scale);
  const y = Math.max(0, (rect.top - box.top - offsetY) / scale);
  const width = Math.min(video.videoWidth - x, rect.width / scale);
  const height = Math.min(video.videoHeight - y, rect.height / scale);
  return width > 8 && height > 8 ? { x, y, width, height } : null;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  top: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  pill: {
    minWidth: 240,
    maxWidth: 360,
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  progressTrack: {
    alignSelf: 'stretch',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    overflow: 'hidden',
  },
  progressFill: {
    height: 4,
    backgroundColor: '#8FD1A5',
  },
  frameArea: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  permission: {
    gap: Spacing.three,
    alignItems: 'center',
    maxWidth: 320,
  },
  actions: {
    width: '100%',
    maxWidth: 360,
    gap: Spacing.three,
    alignItems: 'center',
  },
  shutterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
  },
  dimmed: {
    opacity: 0.6,
  },
  lightText: {
    color: '#FFFFFF',
  },
  center: {
    textAlign: 'center',
  },
});
