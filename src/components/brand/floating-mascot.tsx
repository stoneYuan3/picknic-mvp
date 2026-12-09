import { useFocusEffect } from 'expo-router';
import { useCallback, useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Mascot, type BubbleVariant } from '@/components/brand/mascot';
import { useMascotLayer } from '@/components/brand/mascot-layer';
import { Spacing } from '@/constants/theme';

const WIDTH = 120;
const HEIGHT = 95;
const INSET = 10;

// Bottom padding a scrolling tab screen needs so its last row can scroll clear of the mascot
export const MASCOT_CLEARANCE = HEIGHT + INSET + Spacing.three;

// The mascot pinned to the bottom-right of a tab screen (Home, Vote, Donation): 120 × 95, 10 px from the right edge
// and 10 px above the nav bar's top edge. It renders nothing in place: while the screen is focused it hands its
// mascot to the tab layout's MascotLayerHost, which draws it above the nav bar (stacking, top to bottom: basket,
// speech bubble, nav bar).
type FloatingMascotProps = { bubble?: ReactNode; bubbleVariant?: BubbleVariant; bubbleAlign?: 'top' | 'center' };

export function FloatingMascot({ bubble, bubbleVariant, bubbleAlign }: FloatingMascotProps) {
  const register = useMascotLayer();
  const owner = useId();

  useFocusEffect(
    useCallback(() => {
      register(
        owner,
        <View pointerEvents="box-none" style={styles.anchor}>
          <Mascot bubble={bubble} bubbleVariant={bubbleVariant} bubbleAlign={bubbleAlign} width={WIDTH} height={HEIGHT} />
        </View>,
      );
      return () => register(owner, null);
    }, [register, owner, bubble, bubbleVariant, bubbleAlign]),
  );

  return null;
}

const styles = StyleSheet.create({
  anchor: {
    marginRight: INSET,
    marginBottom: INSET,
  },
});
