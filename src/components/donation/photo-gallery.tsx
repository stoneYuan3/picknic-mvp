import { Feather } from '@react-native-vector-icons/feather';
import { Image } from 'expo-image';
import { useRef, useState, type ComponentRef } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// One donation photo: its Storage path (the cache key), signed URL (missing offline if never seen) and what it shows
export type GalleryPhoto = { path: string; uri: string | undefined; label: string };

// cacheKey = Storage path, so a photo seen once still shows offline (expo-image disk cache; the service worker on web)
function PhotoImage({ photo, fit }: { photo: GalleryPhoto; fit: 'cover' | 'contain' }) {
  if (!photo.uri) return null;
  return (
    <Image
      source={{ uri: photo.uri, cacheKey: photo.path }}
      cachePolicy="disk"
      style={StyleSheet.absoluteFill}
      contentFit={fit}
      transition={150}
      accessibilityIgnoresInvertColors
    />
  );
}

function pageAt(event: NativeSyntheticEvent<NativeScrollEvent>, width: number): number {
  return width ? Math.round(event.nativeEvent.contentOffset.x / width) : 0;
}

type PhotoSliderProps = {
  photos: GalleryPhoto[];
  height: number;
  dotsOffset?: number; // distance of the dots from the bottom, e.g. to clear a sheet overlapping the slider
  onOpen: (index: number) => void;
};

// Full-width swipeable photos (donation page hero) with pill dots like the Home posters; a tap opens the viewer
export function PhotoSlider({ photos, height, dotsOffset = Spacing.three, onOpen }: PhotoSliderProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);

  return (
    <View style={{ height }} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={(e) => setIndex(pageAt(e, width))}
        scrollEventThrottle={32}>
        {photos.map((photo, i) => (
          <Pressable
            key={photo.path}
            accessibilityRole="imagebutton"
            accessibilityLabel={`${photo.label}, open full screen`}
            onPress={() => onOpen(i)}
            style={{ width, height, backgroundColor: theme.backgroundElement }}>
            <PhotoImage photo={photo} fit="cover" />
          </Pressable>
        ))}
      </ScrollView>

      {photos.length > 1 ? (
        <View pointerEvents="none" style={[styles.dots, { bottom: dotsOffset }]}>
          {photos.map((photo, i) => (
            <View
              key={photo.path}
              style={[styles.dot, { backgroundColor: theme.primary }, i === index && styles.dotActive]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

type PhotoViewerProps = {
  photos: GalleryPhoto[];
  startIndex: number;
  onClose: () => void;
};

// Fullscreen photo viewer, like a phone's gallery: black, whole photo, swipe between them. Mounted only while open.
export function PhotoViewer({ photos, startIndex, onClose }: PhotoViewerProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(startIndex);
  const photo = photos[index];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.viewer}>
        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          // Open at the tapped photo (contentOffset isn't supported on web)
          onLayout={() => scroller.current?.scrollTo({ x: startIndex * width, animated: false })}
          onScroll={(e) => setIndex(pageAt(e, width))}
          scrollEventThrottle={32}>
          {photos.map((p) => (
            <View key={p.path} style={{ width, height }}>
              <PhotoImage photo={p} fit="contain" />
            </View>
          ))}
        </ScrollView>

        <View style={[styles.viewerBar, { top: insets.top + Spacing.two }]}>
          <ThemedText style={styles.viewerText} numberOfLines={1}>
            {photo ? `${photo.label} · ${index + 1} / ${photos.length}` : ''}
          </ThemedText>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8} style={styles.close}>
            <Feather name="x" size={28} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dots: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.two,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    opacity: 0.9,
  },
  dotActive: {
    width: 44,
  },
  viewer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  viewerBar: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  viewerText: {
    flex: 1,
    color: '#FFFFFF',
  },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
