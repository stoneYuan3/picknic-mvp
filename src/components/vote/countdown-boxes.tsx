import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { formatCountdown, type Countdown } from '@/hooks/use-countdown';
import { useTheme } from '@/hooks/use-theme';

// HH : MM : SS in yellow boxes (vote-post-confirm.png)
export function CountdownBoxes({ countdown }: { countdown: Countdown }) {
  const theme = useTheme();
  const parts = formatCountdown(countdown).split(':');

  return (
    <View style={styles.row} accessible accessibilityLabel={`${countdown.hours} hours ${countdown.minutes} minutes`}>
      {parts.map((part, i) => (
        <View key={i} style={styles.row}>
          {i > 0 ? <ThemedText style={[styles.digits, { color: theme.navActive }]}>:</ThemedText> : null}
          <View style={[styles.box, { backgroundColor: theme.accent }]}>
            <ThemedText style={[styles.digits, { color: theme.navActive }]}>{part}</ThemedText>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  box: {
    minWidth: 64,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: 6,
    alignItems: 'center',
  },
  digits: {
    fontFamily: BrandFonts.bold,
    fontSize: 32,
    lineHeight: 42,
  },
});
