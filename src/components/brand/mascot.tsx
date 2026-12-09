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
// Thought-bubble placement (bubbleTail), as fractions of the mascot's box, measured on the GIF (tune on a phone): the
// handle's leaf tie is near x 0.51 / y 0.04, so the bubble ends just left of it and its bottom is level with the
// box's top, which puts the dot beside the tie
const TIE_X = 0.4;
const BUBBLE_BOTTOM = 1;
const TAIL_NUDGE_LEFT = 5; // designer: the thought bubble a little further left of the tie
const TAIL_BUBBLE_MAX = 220; // the wrapper's width, so the bubble isn't squeezed into the space left of the tie

export type BubbleVariant = 'accent' | 'outline';

type MascotProps = {
  bubble?: ReactNode; // text (or content) of the speech bubble, shown above-left of the basket
  bubbleVariant?: BubbleVariant; // accent: yellow (Home countdown, sign-in); outline: white with a teal border (Request)
  bubbleAlign?: 'top' | 'center'; // where the in-row bubble sits against the basket (Home's countdown: centre)
  bubbleTail?: boolean; // thought-bubble style: above-left of the basket, a dot by the handle's tie (ui-fix-1208)
  width?: number;
  height?: number; // defaults to the artwork's ratio; the image is contained within width × height
  style?: StyleProp<ViewStyle>;
};

// The Picknic basket mascot (animated GIF; expo-image plays it on web and native), optionally saying something
export function Mascot({
  bubble,
  bubbleVariant = 'accent',
  bubbleAlign = 'top',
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
  const content =
    typeof bubble === 'string' ? (
      <ThemedText type="small" style={{ color: theme.text }}>
        {bubble}
      </ThemedText>
    ) : (
      bubble
    );

  return (
    <View style={[styles.container, style]}>
      {bubble && !bubbleTail ? (
        <View style={[styles.bubble, bubbleColors, bubbleAlign === 'center' && styles.bubbleCentered]}>{content}</View>
      ) : null}
      <Image
        source={MASCOT}
        style={{ width, height, transform: [{ scale: PADDING_SCALE }] }}
        contentFit="contain"
        accessibilityIgnoresInvertColors
        accessible={false}
      />
      {/* Thought bubble (Item detail page.png): above-left of the basket, its dot next to the handle's tie */}
      {bubble && bubbleTail ? (
        <View
          pointerEvents="none"
          style={[styles.tailWrap, { right: width * (1 - TIE_X) + TAIL_NUDGE_LEFT, bottom: height * BUBBLE_BOTTOM }]}>
          <View style={[styles.tailBubble, bubbleColors]}>
            {content}
            <View style={[styles.tail, { backgroundColor: bubbleColors.backgroundColor }]} />
          </View>
        </View>
      ) : null}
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
  bubbleCentered: {
    alignSelf: 'center',
  },
  tailWrap: {
    position: 'absolute',
    width: TAIL_BUBBLE_MAX,
    alignItems: 'flex-end',
  },
  tailBubble: {
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  // The dot between the bubble's bottom-right corner and the tie
  tail: {
    position: 'absolute',
    right: -Spacing.two,
    bottom: -12,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
