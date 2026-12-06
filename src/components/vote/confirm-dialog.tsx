import { Image } from 'expo-image';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { DAILY_VOTES } from '@/lib/votes';

const MASCOT = require('@/assets/images/ui/mascot-happy.png');
const MASCOT_ASPECT = 203 / 160; // source image size
const MASCOT_WIDTH = 180;
const MASCOT_OVERLAP = 70; // how far the basket hangs down into the card

type ConfirmDialogProps = {
  visible: boolean;
  foodName: string;
  voteNumber: number; // 1-based: which of today's votes this is
  leftAfter: number; // votes left today once this one is cast
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

// "Confirm Your Vote!" over a dimmed food type page (draft-2-1202 Item detail-confirm-vote.png): the basket sits on
// the card's top edge; the food's name in capitals; "vote 1 of 3 for today" with a yellow "2 left for today" pill;
// Cancel / Confirm
export function ConfirmDialog({ visible, foodName, voteNumber, leftAfter, busy, error, onConfirm, onCancel }: ConfirmDialogProps) {
  const theme = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={busy ? undefined : onCancel} accessibilityLabel="Close">
        <View style={styles.frame}>
          {/* Taps on the card itself mustn't close it */}
          <Pressable style={[styles.card, { backgroundColor: theme.background }]} onPress={() => {}}>
            <ThemedText style={styles.title} accessibilityRole="header">
              Confirm Your Vote!
            </ThemedText>
            <View>
              <ThemedText style={styles.lead}>You are voting for</ThemedText>
              <ThemedText style={styles.name}>{foodName.toUpperCase()}.</ThemedText>
            </View>
            <View style={styles.countRow}>
              <ThemedText style={styles.count}>
                vote {voteNumber} of {DAILY_VOTES} for today
              </ThemedText>
              <View style={[styles.pill, { backgroundColor: theme.accent }]}>
                <ThemedText style={styles.pillText}>
                  {leftAfter > 0 ? `${leftAfter} left for today` : 'last vote today'}
                </ThemedText>
              </View>
            </View>
            {error ? (
              <ThemedText type="small" themeColor="danger" style={styles.center}>
                {error}
              </ThemedText>
            ) : null}
            <View style={styles.actions}>
              <View style={styles.action}>
                <Button title="Cancel" variant="secondary" disabled={busy} onPress={onCancel} labelStyle={styles.buttonLabel} />
              </View>
              <View style={styles.action}>
                <Button title="Confirm" loading={busy} onPress={onConfirm} labelStyle={styles.buttonLabel} />
              </View>
            </View>
          </Pressable>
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

const MASCOT_HEIGHT = MASCOT_WIDTH / MASCOT_ASPECT;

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
    paddingTop: MASCOT_HEIGHT - MASCOT_OVERLAP,
  },
  card: {
    borderRadius: 24,
    paddingHorizontal: Spacing.four,
    paddingTop: MASCOT_OVERLAP + Spacing.two,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  mascot: {
    position: 'absolute',
    top: 0,
    pointerEvents: 'none',
    alignSelf: 'center',
    width: MASCOT_WIDTH,
    height: MASCOT_HEIGHT,
  },
  title: {
    fontFamily: BrandFonts.bold,
    fontSize: 26,
    lineHeight: 34,
    textAlign: 'center',
  },
  lead: {
    fontSize: 18,
    lineHeight: 26,
    textAlign: 'center',
  },
  name: {
    fontFamily: BrandFonts.bold,
    fontSize: 22,
    lineHeight: 30,
    textAlign: 'center',
  },
  countRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  count: {
    fontSize: 18,
    lineHeight: 26,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  pillText: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  center: {
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.three,
    marginTop: Spacing.one,
  },
  action: {
    flex: 1,
  },
  // ui-fix-1206: the modal's buttons read 18px regular
  buttonLabel: {
    fontFamily: BrandFonts.regular,
    fontSize: 18,
    lineHeight: 24,
  },
});
