import { Feather } from '@react-native-vector-icons/feather';
import { Image } from 'expo-image';
import { Modal, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { CountdownBoxes } from '@/components/vote/countdown-boxes';
import { BrandFonts, Spacing } from '@/constants/theme';
import type { FoodType } from '@/hooks/use-food-catalog';
import type { Countdown } from '@/hooks/use-countdown';
import { useTheme } from '@/hooks/use-theme';
import { foodPhotoUrl } from '@/lib/food-photos';

const TIMER_BORDER = '#F2C7C7'; // soft pink frame around the countdown, as in the mockup

type VoteCountedModalProps = {
  foodType: FoodType | undefined;
  countdown: Countdown;
  onSeeMyPick: () => void;
};

// Shown on the Vote page right after voting (vote-post-confirm.png)
export function VoteCountedModal({ foodType, countdown, onSeeMyPick }: VoteCountedModalProps) {
  const theme = useTheme();
  const uri = foodPhotoUrl(foodType?.photo_path ?? null);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onSeeMyPick}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: theme.background }]}>
          <View style={styles.header}>
            <View style={styles.photo}>
              <View style={[styles.photoClip, { backgroundColor: theme.backgroundElement }]}>
                {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
              </View>
              <View style={[styles.badge, { backgroundColor: theme.accent, borderColor: theme.navActive }]}>
                <Feather name="check" size={18} color={theme.navActive} />
              </View>
            </View>
            <View style={styles.headerText}>
              <ThemedText style={styles.title}>Vote counted</ThemedText>
              <ThemedText style={styles.name}>{foodType?.name ?? ''}</ThemedText>
            </View>
          </View>

          <View style={[styles.timer, { borderColor: TIMER_BORDER }]}>
            <ThemedText style={styles.timerLabel}>You can vote again in</ThemedText>
            <CountdownBoxes countdown={countdown} />
          </View>

          <Button title="See my pick" onPress={onSeeMyPick} />
        </View>
      </View>
    </Modal>
  );
}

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
    borderRadius: 24,
    padding: Spacing.four,
    gap: Spacing.four,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  photo: {
    width: 104,
    height: 104,
  },
  // The photo is clipped to rounded corners; the badge sits outside this box so it can overhang the corner
  photoClip: {
    ...StyleSheet.absoluteFill,
    borderRadius: 6,
    overflow: 'hidden',
  },
  badge: {
    position: 'absolute',
    right: -12,
    bottom: -12,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: Spacing.one,
  },
  title: {
    fontFamily: BrandFonts.bold,
    fontSize: 26,
    lineHeight: 34,
  },
  name: {
    fontSize: 20,
    lineHeight: 28,
  },
  timer: {
    borderWidth: 2,
    borderRadius: 8,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    gap: Spacing.two,
  },
  timerLabel: {
    fontSize: 17,
    lineHeight: 24,
  },
});
