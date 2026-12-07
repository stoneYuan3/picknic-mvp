import { Image } from 'expo-image';
import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const MASCOT = require('@/assets/images/ui/mascot-happy.png');
const MASCOT_ASPECT = 203 / 160; // source image size
const MASCOT_WIDTH = 170;
const MASCOT_HEIGHT = MASCOT_WIDTH / MASCOT_ASPECT;
const MASCOT_POKE = 16; // how far the basket's handle rises above the card
const MASCOT_OFFSET = 16; // how much of the basket's right side the card's edge cuts off (Voting (2).png)
const MASCOT_NUDGE = 15; // pushed further into the bottom-right corner, still clipped by the card (designer, 2026-12-07)
const EDGE = 6; // the teal bottom edge, which the basket stands on
const RADIUS = 20;
const AUTO_CLOSE_MS = 3000;

// Right after a vote that leaves some votes for today (draft-2-1202 vote-delay-screen.png): "Vote confirmed! You
// have 2 votes left today." on a cream card with a teal bottom edge, the basket in its bottom-right corner, standing
// on the edge with its handle poking out of the top (ui-fix-1205: Voting (2).png).
// Shows for a few seconds and closes itself, or sooner on a tap anywhere; then the user can vote again.
export function VoteConfirmedToast({ left, onClose }: { left: number; onClose: () => void }) {
  const theme = useTheme();

  useEffect(() => {
    const timer = setTimeout(onClose, AUTO_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        <View style={styles.frame}>
          <View
            style={[styles.card, { backgroundColor: theme.background, borderBottomColor: theme.primary }]}
            accessibilityLiveRegion="polite">
            <ThemedText style={styles.text}>
              Vote confirmed! You have{' '}
              <ThemedText style={[styles.text, { color: theme.accentOrange }]}>
                {left} {left === 1 ? 'vote' : 'votes'} left
              </ThemedText>{' '}
              today.
            </ThemedText>
          </View>
          <View pointerEvents="none" style={styles.mascotClip}>
            <Image
              source={MASCOT}
              style={styles.mascot}
              contentFit="contain"
              accessibilityIgnoresInvertColors
              accessible={false}
            />
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.three,
  },
  frame: {
    width: '100%',
    maxWidth: 400,
  },
  // Text on the left ~60%; the rest is left for the basket
  card: {
    minHeight: MASCOT_HEIGHT - MASCOT_POKE + EDGE, // tall enough for the basket
    justifyContent: 'center',
    borderRadius: RADIUS,
    borderBottomWidth: EDGE,
    paddingVertical: Spacing.three,
    paddingLeft: Spacing.four,
    // the basket's transparent edge may overlap the text a little
    paddingRight: MASCOT_WIDTH - MASCOT_OFFSET - Spacing.three,
  },
  text: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 18, // Figma
    lineHeight: 28,
  },
  // Over the card's right side, from above its top down to the teal edge; clips the basket at the card's right edge
  // and rounded corner, but lets the handle out of the top
  mascotClip: {
    position: 'absolute',
    top: -MASCOT_POKE,
    right: 0,
    bottom: EDGE,
    width: MASCOT_WIDTH,
    overflow: 'hidden',
    borderBottomRightRadius: RADIUS - EDGE,
  },
  mascot: {
    position: 'absolute',
    bottom: -MASCOT_NUDGE, // the teal edge hides the basket's bottom
    right: -MASCOT_OFFSET - MASCOT_NUDGE,
    width: MASCOT_WIDTH,
    height: MASCOT_HEIGHT,
  },
});
