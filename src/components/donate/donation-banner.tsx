import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { FoodPhoto } from '@/components/food/food-photo';
import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const MASCOT = require('@/assets/images/ui/mascot-happy.png');
const MASCOT_ASPECT = 203 / 160; // source image size

type DonationBannerProps = {
  foodTypeName: string | undefined;
  thumbUri: string | null | undefined;
};

// "Your donation <food type>" (draft-2 Item Details / Review / Success): a yellow banner with the photo on the left
// and the mascot peeking in from the right edge
export function DonationBanner({ foodTypeName, thumbUri }: DonationBannerProps) {
  const theme = useTheme();

  return (
    <View style={[styles.banner, { backgroundColor: theme.accentSoft }]}>
      <View style={[styles.thumb, { backgroundColor: theme.backgroundElement }]}>
        <FoodPhoto uri={thumbUri} />
      </View>
      <View style={styles.text}>
        <ThemedText style={styles.caption}>Your donation</ThemedText>
        <ThemedText style={styles.name} numberOfLines={2}>
          {foodTypeName ?? 'Choose a food type'}
        </ThemedText>
      </View>
      <Image source={MASCOT} style={styles.mascot} contentFit="contain" accessible={false} />
    </View>
  );
}

const MASCOT_WIDTH = 115;

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.two + Spacing.one,
    paddingRight: MASCOT_WIDTH / 2, // room for the visible half of the mascot
    borderRadius: 12,
    overflow: 'hidden',
    boxShadow: '0 4px 8px rgba(0, 0, 0, 0.12)',
  },
  thumb: {
    width: 90,
    height: 90,
    borderRadius: 10,
    overflow: 'hidden',
  },
  text: {
    flex: 1,
    zIndex: 1, // a long name runs over the mascot rather than under it
  },
  caption: {
    fontSize: 16,
    lineHeight: 22,
  },
  name: {
    fontFamily: BrandFonts.bold,
    fontSize: 20,
    lineHeight: 26,
  },
  // Resting on the bottom edge with its face in view, a little off the right edge (Item Details (Step 2) mockup)
  mascot: {
    position: 'absolute',
    right: -MASCOT_WIDTH * 0.15 - 10,
    bottom: -Spacing.one - 10,
    width: MASCOT_WIDTH,
    height: MASCOT_WIDTH / MASCOT_ASPECT,
  },
});
