import { Feather } from '@react-native-vector-icons/feather';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import {
  GUIDED_CAMERA_SUPPORTED,
  GuidedCamera,
  requestMotionPermission,
  type GuideKind,
} from '@/components/donate/guided-camera';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getPhotoUri } from '@/lib/local-db';
import { checkPhotoQuality } from '@/lib/photo-check';
import type { FrameIssue } from '@/lib/photo-quality';
import { capturePhoto, PhotoPermissionError, type PhotoSource } from '@/lib/photos';

const GALLERY_ISSUES: Record<FrameIssue, string> = {
  dark: 'too dark',
  bright: 'washed out',
  glare: 'shiny with glare',
  blurry: 'blurry',
};

type PhotoFieldProps = {
  refs: string[]; // stored photo refs of this kind, in order
  max: number;
  invalid?: boolean;
  onAdd: (ref: string) => void;
  onReplace: (oldRef: string, newRef: string) => void;
  onRemove: (ref: string) => void;
  guide?: GuideKind; // label photos: open the guided camera (web) and check gallery picks
};

// Thumbnails with Retake / Remove, plus camera or gallery buttons while there's room (spec §5.3)
export function PhotoField({ refs, max, invalid, onAdd, onReplace, onRemove, guide }: PhotoFieldProps) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<{ ref: string; text: string } | null>(null); // gallery photo looks poor
  const [guided, setGuided] = useState<{ replacing?: string } | null>(null); // guided camera open

  const guidedCamera = !!guide && GUIDED_CAMERA_SUPPORTED;

  function store(ref: string, replacing?: string) {
    if (replacing) onReplace(replacing, ref);
    else onAdd(ref);
  }

  function takePhoto(replacing?: string) {
    if (!guidedCamera) {
      void capture('camera', replacing);
      return;
    }
    requestMotionPermission(); // must run inside the tap on iOS
    setError(null);
    setGuided({ replacing });
  }

  async function capture(source: PhotoSource, replacing?: string) {
    setError(null);
    setBusy(true);
    try {
      const ref = await capturePhoto(source);
      if (ref) {
        store(ref, replacing);
        if (guide && source === 'library') {
          const uri = await getPhotoUri(ref);
          const issue = uri ? await checkPhotoQuality(uri) : null;
          if (issue) setWarning({ ref, text: `This photo looks ${GALLERY_ISSUES[issue]}, so the label may be hard to read. You may want to retake it.` });
        }
      }
    } catch (e) {
      setError(e instanceof PhotoPermissionError ? e.message : 'Couldn’t save that photo. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      {refs.length > 0 ? (
        <View style={styles.thumbs}>
          {refs.map((ref) => (
            <View key={ref} style={styles.thumbColumn}>
              <Thumb photoRef={ref} />
              <View style={styles.thumbActions}>
                <SmallAction label="Retake" onPress={() => takePhoto(ref)} />
                <SmallAction label="Remove" onPress={() => onRemove(ref)} />
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {refs.length < max ? (
        <View style={styles.addRow}>
          <AddButton icon="camera" label="Take photo" invalid={invalid} disabled={busy} onPress={() => takePhoto()} />
          <AddButton icon="image" label="From gallery" invalid={invalid} disabled={busy} onPress={() => capture('library')} />
          {busy ? <ActivityIndicator color={theme.primary} /> : null}
        </View>
      ) : null}

      {warning && refs.includes(warning.ref) ? (
        <ThemedText type="small" themeColor="textSecondary">
          {warning.text}
        </ThemedText>
      ) : null}

      {error ? (
        <ThemedText type="small" themeColor="danger">
          {error}
        </ThemedText>
      ) : null}

      {guidedCamera && guide && guided ? (
        <GuidedCamera
          visible
          kind={guide}
          onCaptured={(ref) => {
            store(ref, guided.replacing);
            setGuided(null);
          }}
          onCancel={() => setGuided(null)}
          onFallback={() => {
            const replacing = guided.replacing;
            setGuided(null);
            void capture('camera', replacing);
          }}
        />
      ) : null}
    </View>
  );
}

function Thumb({ photoRef }: { photoRef: string }) {
  const theme = useTheme();
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPhotoUri(photoRef).then((next) => {
      if (!cancelled) setUri(next);
    });
    return () => {
      cancelled = true;
    };
  }, [photoRef]);

  return (
    <View style={[styles.thumb, { backgroundColor: theme.backgroundElement }]}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
    </View>
  );
}

function SmallAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6}>
      <ThemedText type="smallBold" themeColor="primary">
        {label}
      </ThemedText>
    </Pressable>
  );
}

function AddButton({
  icon,
  label,
  invalid,
  disabled,
  onPress,
}: {
  icon: 'camera' | 'image';
  label: string;
  invalid?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.add,
        { borderColor: invalid ? theme.danger : theme.line, backgroundColor: theme.surface },
        (pressed || disabled) && styles.dimmed,
      ]}>
      <Feather name={icon} size={18} color={theme.text} />
      <ThemedText type="smallBold">{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  thumbs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  thumbColumn: {
    gap: Spacing.one,
    alignItems: 'center',
  },
  thumb: {
    width: 96,
    height: 96,
    borderRadius: 10,
    overflow: 'hidden',
  },
  thumbActions: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 10,
  },
  dimmed: {
    opacity: 0.6,
  },
});
