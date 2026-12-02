import { Image } from 'expo-image';
import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const MASCOT = require('@/assets/images/ui/mascot-happy.png');
const MASCOT_ASPECT = 203 / 160; // source image size
const AUTO_CLOSE_MS = 2500;

// Right after a vote that leaves some votes for today (new-vote-ui/Voting-5.png): "Vote confirmed! You have
// 2 votes left today." over the big mascot. Closes on a tap or by itself.
export function VoteConfirmedToast({ left, onClose }: { left: number; onClose: () => void }) {
  const theme = useTheme();

  useEffect(() => {
    const timer = setTimeout(onClose, AUTO_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        <View style={[styles.card, { backgroundColor: theme.surface }]} accessibilityLiveRegion="polite">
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
      </Pressable>
    </Modal>
  );
}

const MASCOT_WIDTH = 300;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 20,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.four,
    zIndex: 1,
  },
  text: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 22,
    lineHeight: 32,
    textAlign: 'center',
  },
  // The basket peeks out from under the card, as in the mockup
  mascot: {
    width: MASCOT_WIDTH,
    height: MASCOT_WIDTH / MASCOT_ASPECT,
    marginTop: -Spacing.three,
  },
});
