import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const MASCOT = require('@/assets/images/ui/mascot-happy.png');
const ASPECT = 203 / 160; // source image size

export type BubbleVariant = 'accent' | 'outline';

type MascotProps = {
  bubble?: ReactNode; // text (or content) of the speech bubble, shown above-left of the basket
  bubbleVariant?: BubbleVariant; // accent: yellow (Home countdown, sign-in); outline: white with a teal border (Request)
  width?: number;
  height?: number; // defaults to the artwork's ratio; the image is contained within width × height
  style?: StyleProp<ViewStyle>;
};

// The PickNic basket mascot, optionally saying something
export function Mascot({ bubble, bubbleVariant = 'accent', width = 180, height = width / ASPECT, style }: MascotProps) {
  const theme = useTheme();
  const bubbleColors =
    bubbleVariant === 'outline'
      ? { backgroundColor: theme.surface, borderColor: theme.primary, borderWidth: 1.5 }
      : { backgroundColor: theme.accent };

  return (
    <View style={[styles.container, style]}>
      {bubble ? (
        <View style={[styles.bubble, bubbleColors]}>
          {typeof bubble === 'string' ? (
            <ThemedText type="small" style={{ color: theme.text }}>
              {bubble}
            </ThemedText>
          ) : (
            bubble
          )}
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
  // The bubble overlaps the basket's left edge a little (draft-2 Home.png / Donation.png); the basket, rendered
  // after it, is drawn on top of the overlap
  bubble: {
    flexShrink: 1,
    alignSelf: 'flex-start',
    marginRight: -Spacing.three,
    maxWidth: 220,
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
});
