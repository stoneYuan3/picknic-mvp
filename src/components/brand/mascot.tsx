import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const MASCOT = require('@/assets/images/ui/mascot-happy.png');
const ASPECT = 203 / 160; // source image size

type MascotProps = {
  bubble?: ReactNode; // text (or content) of the yellow speech bubble, shown above-left of the basket
  width?: number;
  height?: number; // defaults to the artwork's ratio; the image is contained within width × height
  style?: StyleProp<ViewStyle>;
};

// The PickNic basket mascot, optionally saying something
export function Mascot({ bubble, width = 180, height = width / ASPECT, style }: MascotProps) {
  const theme = useTheme();

  return (
    <View style={[styles.container, style]}>
      {bubble ? (
        <View style={styles.bubbleColumn}>
          <View style={[styles.bubble, { backgroundColor: theme.accent }]}>
            {typeof bubble === 'string' ? <ThemedText type="small">{bubble}</ThemedText> : bubble}
          </View>
          <View style={[styles.dot, { backgroundColor: theme.accent }]} />
        </View>
      ) : null}
      <Image
        source={MASCOT}
        style={{ width, height }}
        contentFit="contain"
        accessibilityIgnoresInvertColors
        accessible={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
  },
  bubbleColumn: {
    flexShrink: 1,
    alignSelf: 'flex-start',
    alignItems: 'flex-end',
    gap: Spacing.one,
    marginRight: -Spacing.three, // the bubble's tail dot tucks in towards the basket
  },
  bubble: {
    maxWidth: 220,
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: Spacing.three,
  },
});
