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
import { DAILY_VOTES } from '@/lib/votes';

const TIMER_BORDER = '#F2C7C7'; // soft pink frame around the countdown, as in the mockup

type PicksLockedModalProps = {
  picks: (FoodType | undefined)[]; // today's picks, oldest first
  countdown: Countdown;
  onClose: () => void; // dismissed without the button (back / Esc)
  onViewPicks: () => void;
};

// Shown on the Vote page right after the last vote of the day (new-vote-ui/Voting-1.png): today's picks, and
// when voting opens again. "View my picks" opens the My Picks page.
export function PicksLockedModal({ picks, countdown, onClose, onViewPicks }: PicksLockedModalProps) {
  const theme = useTheme();

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: theme.background }]}>
          <View style={styles.heading}>
            <ThemedText style={styles.title}>ALL {DAILY_VOTES} PICKS LOCKED!</ThemedText>
            <ThemedText style={styles.subtitle}>Your votes have been saved.</ThemedText>
          </View>

          <View style={styles.photos}>
            {picks.map((foodType, i) => {
              const uri = foodPhotoUrl(foodType?.photo_path ?? null);
              return (
                <View
                  key={foodType?.id ?? i}
                  style={[styles.photo, { backgroundColor: theme.backgroundElement }]}
                  accessible
                  accessibilityLabel={foodType?.name ?? 'Your pick'}>
                  {uri ? (
                    <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  ) : (
                    <Feather name="check" size={24} color={theme.textSecondary} />
                  )}
                </View>
              );
            })}
          </View>

          <View style={[styles.timer, { borderColor: TIMER_BORDER }]}>
            <ThemedText style={styles.timerLabel}>You can vote again in</ThemedText>
            <CountdownBoxes countdown={countdown} />
          </View>

          <Button title="View my picks" onPress={onViewPicks} />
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
  heading: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  title: {
    fontFamily: BrandFonts.bold,
    fontSize: 26,
    lineHeight: 34,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 18,
    lineHeight: 26,
    textAlign: 'center',
  },
  photos: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  photo: {
    flex: 1,
    maxWidth: 100,
    aspectRatio: 1,
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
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
