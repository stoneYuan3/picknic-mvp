import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Mascot, type BubbleVariant } from '@/components/brand/mascot';
import { Spacing } from '@/constants/theme';

const WIDTH = 120;
const HEIGHT = 95;
const INSET = 10;

// Bottom padding a scrolling tab screen needs so its last row can scroll clear of the mascot (and the nav bump)
export const MASCOT_CLEARANCE = HEIGHT + INSET + Spacing.three;

// The mascot pinned to the bottom-right of a tab screen (Home, Vote): 120 × 95, 10 px from the right edge and
// 10 px above the nav bar's top edge (TabScreen ends there; the active tab's bump doesn't count). Render it as
// the last child of TabScreen so it stays put while the content scrolls.
export function FloatingMascot({ bubble, bubbleVariant }: { bubble?: ReactNode; bubbleVariant?: BubbleVariant }) {
  return (
    <View pointerEvents="box-none" style={styles.anchor}>
      <Mascot bubble={bubble} bubbleVariant={bubbleVariant} width={WIDTH} height={HEIGHT} />
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    right: INSET,
    bottom: INSET,
  },
});
