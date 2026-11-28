import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type StepProgressProps = {
  count: number;
  current: number; // 1-based
};

// One dash per step: done and current dashes in the brand colour, the current one wider, the rest muted
export function StepProgress({ count, current }: StepProgressProps) {
  const theme = useTheme();

  return (
    <View
      style={styles.row}
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${current} of ${count}`}
      accessibilityValue={{ min: 1, max: count, now: current }}>
      {Array.from({ length: count }, (_, i) => {
        const step = i + 1;
        return (
          <View
            key={step}
            style={[
              styles.dash,
              step === current && styles.current,
              { backgroundColor: step <= current ? theme.primary : theme.backgroundSelected },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.one + Spacing.half,
  },
  dash: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  current: {
    flex: 2,
  },
});
