import { Image } from 'expo-image';
import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const MASCOT = require('@/assets/images/ui/mascot-happy.png');
const MASCOT_ASPECT = 203 / 160; // source image size
const MASCOT_WIDTH = 170;
const MASCOT_POKE = 28; // how far the basket's handle rises above the card
const AUTO_CLOSE_MS = 3000;

// Right after a vote that leaves some votes for today (draft-2-1202 vote-delay-screen.png): "Vote confirmed! You
// have 2 votes left today." on a cream card with a teal bottom edge, the basket on its right poking out of the top.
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
          <Image
            source={MASCOT}
            style={styles.mascot}
            contentFit="contain"
            accessibilityIgnoresInvertColors
            accessible={false}
          />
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
    minHeight: MASCOT_WIDTH / MASCOT_ASPECT - MASCOT_POKE,
    justifyContent: 'center',
    borderRadius: 20,
    borderBottomWidth: 6,
    paddingVertical: Spacing.three,
    paddingLeft: Spacing.four,
    paddingRight: MASCOT_WIDTH - Spacing.three, // the basket's transparent edge may overlap the text a little
  },
  text: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 22,
    lineHeight: 30,
  },
  // Drawn over the card's right side, its handle poking above the top edge
  mascot: {
    position: 'absolute',
    right: -Spacing.one,
    top: -MASCOT_POKE,
    width: MASCOT_WIDTH,
    height: MASCOT_WIDTH / MASCOT_ASPECT,
  },
});
