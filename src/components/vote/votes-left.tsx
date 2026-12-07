import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { DAILY_VOTES } from '@/lib/votes';

const DOT_BORDER = '#65A6A5'; // from Figma (ui-fix 2026-12-07)

// "Votes left ○○○" under the Vote page title (new-vote-ui/Voting*.png). As drawn in the mockups, a dot fills in for
// each vote used today: none filled at the start of the day, all filled once every vote is in.
export function VotesLeft({ used }: { used: number }) {
  const theme = useTheme();
  const left = Math.max(0, DAILY_VOTES - used);

  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${left} of ${DAILY_VOTES} votes left today`}>
      <ThemedText style={styles.label}>Votes left</ThemedText>
      <View style={styles.dots}>
        {Array.from({ length: DAILY_VOTES }, (_, i) => (
          <View
            key={i}
            style={[styles.dot, { borderColor: DOT_BORDER }, i < used && { backgroundColor: theme.primary }]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  label: {
    fontSize: 20,
    lineHeight: 28,
  },
  dots: {
    flexDirection: 'row',
    gap: Spacing.two + Spacing.one,
  },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.8,
  },
});
