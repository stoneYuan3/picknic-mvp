import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const MASCOT = require('@/assets/images/ui/mascot-happy.gif'); // animated (ui-fix-1208 fufu_happy.gif)
const ASPECT = 474 / 397; // source image size
// The GIF has transparent padding around the basket (about 15% of the frame); drawing it this much bigger keeps the
// basket the size the static PNG had in the same box, without changing the layout
const PADDING_SCALE = 1.18;

export type BubbleVariant = 'accent' | 'outline';

type MascotProps = {
  bubble?: ReactNode; // text (or content) of the speech bubble, shown above-left of the basket
  bubbleVariant?: BubbleVariant; // accent: yellow (Home countdown, sign-in); outline: white with a teal border (Request)
  bubbleTail?: boolean; // thought-bubble style: raised, clear of the basket, with a dot at its bottom-right (ui-fix-1208)
  width?: number;
  height?: number; // defaults to the artwork's ratio; the image is contained within width × height
  style?: StyleProp<ViewStyle>;
};

// The Picknic basket mascot (animated GIF; expo-image plays it on web and native), optionally saying something
export function Mascot({
  bubble,
  bubbleVariant = 'accent',
  bubbleTail = false,
  width = 180,
  height = width / ASPECT,
  style,
}: MascotProps) {
  const theme = useTheme();
  const bubbleColors =
    bubbleVariant === 'outline'
      ? { backgroundColor: theme.surface, borderColor: theme.primary, borderWidth: 1.5 }
      : { backgroundColor: theme.accent };

  return (
    <View style={[styles.container, style]}>
      {bubble ? (
        <View style={[styles.bubble, bubbleColors, bubbleTail && styles.bubbleRaised]}>
          {typeof bubble === 'string' ? (
            <ThemedText type="small" style={{ color: theme.text }}>
              {bubble}
            </ThemedText>
          ) : (
            bubble
          )}
          {bubbleTail ? <View style={[styles.tail, { backgroundColor: bubbleColors.backgroundColor }]} /> : null}
        </View>
      ) : null}
      <Image
        source={MASCOT}
        style={{ width, height, transform: [{ scale: PADDING_SCALE }] }}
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
  // Item detail page.png: higher than the basket's top, and not overlapping it so the dot shows
  bubbleRaised: {
    marginTop: -Spacing.three,
    marginRight: Spacing.one,
  },
  tail: {
    position: 'absolute',
    right: -Spacing.one,
    bottom: -14,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
