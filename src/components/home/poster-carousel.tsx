import { Image } from 'expo-image';
import { useState } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Promotional posters for the app (note-home.txt). Add one by dropping it in assets/images/ui/ and listing it here.
const POSTERS: { source: number; label: string }[] = [
  { source: require('@/assets/images/ui/home-news-0.png'), label: 'PickNic: voting period active now!' },
  { source: require('@/assets/images/ui/home-news-1.png'), label: 'New item: Orange Juice' },
];
const ASPECT = 372 / 200; // poster artwork size

// Swipeable poster slider with dots; the current dot stretches into a pill. Dots hide when there's one poster.
export function PosterCarousel() {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);

  function onLayout(event: LayoutChangeEvent) {
    setWidth(event.nativeEvent.layout.width);
  }

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!width) return;
    setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  }

  return (
    <View style={styles.container} onLayout={onLayout}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        style={styles.scroller}>
        {POSTERS.map((poster) => (
          <Image
            key={poster.label}
            source={poster.source}
            style={[styles.poster, { width, height: width / ASPECT }]}
            contentFit="cover"
            accessibilityRole="image"
            accessibilityLabel={poster.label}
          />
        ))}
      </ScrollView>

      {POSTERS.length > 1 ? (
        <View style={styles.dots}>
          {POSTERS.map((poster, i) => (
            <View
              key={poster.label}
              style={[styles.dot, { backgroundColor: theme.primary }, i === index && styles.dotActive]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  scroller: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  poster: {
    borderRadius: 12,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.two,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  dotActive: {
    width: 44,
  },
});
