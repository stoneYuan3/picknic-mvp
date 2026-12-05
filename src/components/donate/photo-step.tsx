import { Feather } from '@react-native-vector-icons/feather';
import { Image } from 'expo-image';
import { useImperativeHandle, useState, type Ref } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { GUIDED_CAMERA_SUPPORTED, GuidedCamera, requestMotionPermission } from '@/components/donate/guided-camera';
import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useStoredPhoto } from '@/hooks/use-stored-photo';
import { useTheme } from '@/hooks/use-theme';
import type { PhotoStepKind } from '@/lib/donations/steps';
import { judgeLabel, MISMATCH_HINTS, NOT_LABEL_HINTS, type LabelVerdict } from '@/lib/label-check';
import { classifyStoredPhoto } from '@/lib/label-classifier';
import { deletePhoto, getPhotoUri } from '@/lib/local-db';
import { capturePhoto, PhotoPermissionError, type PhotoSource } from '@/lib/photos';

const CAMERA = require('@/assets/images/ui/donate-camera.svg');

// Lets footer buttons open the camera, the same as tapping the frame (step 1's "Take Photo"), or the photo library
export type PhotoStepHandle = { takePhoto: () => void; chooseFromLibrary: () => void };

type PhotoStepProps = {
  ref?: Ref<PhotoStepHandle>;
  kind: PhotoStepKind;
  photoRef: string | null;
  onCapture: (ref: string) => void; // the parent swaps it in and deletes any photo it replaces
  error?: string;
  compact?: boolean; // step 2: a shorter, tinted frame with a "Take a clear photo" caption (two frames per screen)
  fill?: boolean; // the frame takes the height left in a flexGrow parent, so the step fits the screen (step 1)
};

// One photo in a framed area; the whole frame is the button (donation notes), camera only. Label photos (nutrition,
// ingredients) go through the quality-checked guided camera on the web; the item photo and native builds use the
// system camera.
export function PhotoStep({ ref, kind, photoRef, onCapture, error, compact, fill }: PhotoStepProps) {
  const theme = useTheme();
  const uri = useStoredPhoto(photoRef);
  const [busy, setBusy] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [guidedOpen, setGuidedOpen] = useState(false);
  const [labelHint, setLabelHint] = useState<string | null>(null); // soft mismatch hint for the phone-camera photo

  const guided = kind !== 'food' && GUIDED_CAMERA_SUPPORTED;

  // The phone camera can't be guided, so label photos are checked after the shot; "not a label" is discarded.
  // The library is only offered for the custom food type photo; donations stay camera-only.
  async function systemCamera(source: PhotoSource = 'camera') {
    setCaptureError(null);
    setLabelHint(null);
    setBusy(true);
    try {
      const ref = await capturePhoto(source);
      if (!ref) return;
      if (kind !== 'food') {
        const verdict = await labelVerdict(ref, kind);
        if (verdict === 'not_label') {
          void deletePhoto(ref);
          setCaptureError(`${NOT_LABEL_HINTS[kind]}. Please retake it.`);
          return;
        }
        if (verdict === 'mismatch') setLabelHint(MISMATCH_HINTS[kind]);
      }
      onCapture(ref);
    } catch (e) {
      setCaptureError(e instanceof PhotoPermissionError ? e.message : 'Couldn’t save that photo. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function takePhoto() {
    if (!guided) {
      void systemCamera();
      return;
    }
    requestMotionPermission(); // must run inside the tap on iOS
    setCaptureError(null);
    setLabelHint(null);
    setGuidedOpen(true);
  }

  useImperativeHandle(ref, () => ({ takePhoto, chooseFromLibrary: () => void systemCamera('library') }));

  const frameColor = error && !photoRef ? theme.danger : theme.primary;

  return (
    <View style={[styles.container, fill && styles.fillContainer]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={photoRef ? 'Retake photo' : 'Take photo'}
        disabled={busy}
        onPress={takePhoto}
        style={[
          styles.frame,
          compact && styles.compactFrame,
          fill && styles.fillFrame,
          { borderColor: frameColor, backgroundColor: compact ? theme.primarySoft : theme.background },
        ]}>
        {uri ? <Image source={{ uri }} style={styles.photo} contentFit="cover" transition={150} /> : null}

        <Corner style={styles.topLeft} color={frameColor} />
        <Corner style={styles.topRight} color={frameColor} />
        <Corner style={styles.bottomLeft} color={frameColor} />
        <Corner style={styles.bottomRight} color={frameColor} />

        {photoRef ? (
          <View style={[styles.retake, { backgroundColor: theme.accent }]}>
            <Feather name="camera" size={16} color={theme.text} />
            <ThemedText type="small">Retake</ThemedText>
          </View>
        ) : (
          <View style={styles.empty}>
            {busy ? (
              <ActivityIndicator color={theme.primary} />
            ) : (
              <Image source={CAMERA} style={compact ? styles.cameraCompact : styles.camera} contentFit="contain" />
            )}
            {compact ? (
              <ThemedText style={[styles.caption, { color: theme.primary }]}>Take a clear photo</ThemedText>
            ) : null}
          </View>
        )}
      </Pressable>

      {captureError || error ? (
        <ThemedText type="small" themeColor="danger">
          {captureError ?? error}
        </ThemedText>
      ) : labelHint ? (
        <ThemedText type="small" themeColor="textSecondary">
          {labelHint}
        </ThemedText>
      ) : null}

      {guided && guidedOpen ? (
        <GuidedCamera
          visible
          kind={kind}
          onCaptured={(ref) => {
            onCapture(ref);
            setGuidedOpen(false);
          }}
          onCancel={() => setGuidedOpen(false)}
          onFallback={() => {
            setGuidedOpen(false);
            void systemCamera();
          }}
        />
      ) : null}
    </View>
  );
}

// null: not checked (native, or the model couldn't run), so the photo is kept
async function labelVerdict(ref: string, kind: Exclude<PhotoStepKind, 'food'>): Promise<LabelVerdict | null> {
  const uri = await getPhotoUri(ref);
  const scores = uri ? await classifyStoredPhoto(uri) : null;
  return scores ? judgeLabel(scores, kind) : null;
}

function Corner({ style, color }: { style: object; color: string }) {
  return <View pointerEvents="none" style={[styles.corner, style, { borderColor: color }]} />;
}

const CORNER = 36;
const INSET = 14;

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  frame: {
    width: '100%',
    aspectRatio: 3 / 4,
    maxHeight: 520,
    alignSelf: 'center',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fillContainer: {
    flex: 1,
  },
  fillFrame: {
    flex: 1,
    aspectRatio: undefined,
    minHeight: 240,
  },
  compactFrame: {
    aspectRatio: undefined,
    height: 180,
  },
  photo: {
    position: 'absolute',
    top: INSET,
    left: INSET,
    right: INSET,
    bottom: INSET,
    borderRadius: 6,
  },
  corner: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
  },
  topLeft: { top: INSET, left: INSET, borderTopWidth: 3, borderLeftWidth: 3 },
  topRight: { top: INSET, right: INSET, borderTopWidth: 3, borderRightWidth: 3 },
  bottomLeft: { bottom: INSET, left: INSET, borderBottomWidth: 3, borderLeftWidth: 3 },
  bottomRight: { bottom: INSET, right: INSET, borderBottomWidth: 3, borderRightWidth: 3 },
  empty: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  camera: {
    width: 136,
    height: 136,
  },
  cameraCompact: {
    width: 64,
    height: 64,
  },
  caption: {
    fontFamily: BrandFonts.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  retake: {
    position: 'absolute',
    top: INSET + Spacing.two,
    right: INSET + Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + Spacing.half,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 10,
  },
});
