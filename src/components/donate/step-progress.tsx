import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// The current dash's gradient from Figma (donation notes): linear-gradient(90deg, #61B9B0 0%, #FAC750 209.04%).
// The yellow stop sits past the end, so the dash only reaches the colour 1/2.09 of the way along: #AAC082.
const CURRENT_GRADIENT = ['#61B9B0', '#AAC082'] as const;
const UPCOMING = '#A6DAD5'; // light teal for steps still to come

type StepProgressProps = {
  count: number;
  current: number; // 1-based
};

// One dash per step: done dashes teal, the current one wider with the teal-to-olive gradient, upcoming ones light teal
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
        return step === current ? (
          <LinearGradient
            key={step}
            colors={CURRENT_GRADIENT}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={[styles.dash, styles.current]}
          />
        ) : (
          <View key={step} style={[styles.dash, { backgroundColor: step < current ? theme.primary : UPCOMING }]} />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  dash: {
    flex: 1,
    height: 8,
    borderRadius: 4,
  },
  current: {
    flex: 2,
  },
});
