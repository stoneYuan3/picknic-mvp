import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// The current dash's gradient from Figma (donation notes): linear-gradient(90deg, #61B9B0 0%, #FAC750 209.04%).
// The yellow stop sits past the end, so the dash only reaches the colour 1/2.09 of the way along: #AAC082.
const CURRENT_GRADIENT = ['#61B9B0', '#AAC082'] as const;
const UPCOMING = '#A6DAD5'; // light teal for steps still to come

type Gradient = readonly [string, string];

// The donation form's dash gets yellower step by step (draft-2-1202 notes). Each Figma gradient runs #61B9B0 →
// #FAC750 with stops outside the dash, so these are the colours actually visible at the dash's two ends:
//   2 nutrition facts: linear-gradient(90deg, #61B9B0 -34.46%, #FAC750 169.21%)
//   3 item details:    linear-gradient(90deg, #61B9B0 -70.34%, #FAC750 135.59%)
//   4 review:          linear-gradient(90deg, #61B9B0 -105.93%, #FAC750 100%)
export const DONATION_GRADIENTS: Record<number, Gradient> = {
  1: CURRENT_GRADIENT,
  2: ['#7BBBA0', '#C6C271'],
  3: ['#95BE8F', '#E0C561'],
  4: ['#B0C07F', '#FAC750'],
};

type StepProgressProps = {
  count: number;
  current: number; // 1-based
  gradients?: Record<number, Gradient>; // the current dash's gradient per step; CURRENT_GRADIENT when not given
};

// One dash per step: done dashes teal, the current one wider with the teal-to-olive gradient, upcoming ones light teal
export function StepProgress({ count, current, gradients }: StepProgressProps) {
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
            colors={gradients?.[step] ?? CURRENT_GRADIENT}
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
