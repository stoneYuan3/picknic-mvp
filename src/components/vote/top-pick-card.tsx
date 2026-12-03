import { Feather } from '@react-native-vector-icons/feather';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { TOP_PICK_MIN } from '@/lib/votes';

const MASCOT = require('@/assets/images/ui/mascot-happy.png');
const MASCOT_ASPECT = 203 / 160; // source image size
const MASCOT_WIDTH = 130;

// Top of My Picks (draft-2-1202 my-picks.png): the food type the user backed most this week, with a "Your Top
// Pick" pill and the basket peeking in from the right edge. White card with a teal bottom edge.
export function TopPickCard({ name }: { name: string }) {
  const theme = useTheme();

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderBottomColor: theme.primary }]}>
      <View style={styles.text}>
        <View style={[styles.pill, { backgroundColor: theme.accent }]}>
          <Feather name="star" size={14} color={theme.text} />
          <ThemedText style={styles.pillText}>Your Top Pick</ThemedText>
        </View>
        <ThemedText style={styles.title}>
          You have voted for {name.toLowerCase()} {TOP_PICK_MIN}+ times!
        </ThemedText>
        <ThemedText style={styles.body}>
          You’ve backed this item {TOP_PICK_MIN}+ times—your votes help show donors what students want most.
        </ThemedText>
      </View>
      <Image
        source={MASCOT}
        style={styles.mascot}
        contentFit="contain"
        accessibilityIgnoresInvertColors
        accessible={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: 20,
    borderBottomWidth: 6,
    overflow: 'hidden', // the basket is cut off by the card's right edge
    boxShadow: '0 3px 6px rgba(0, 0, 0, 0.12)',
  },
  text: {
    flex: 1,
    gap: Spacing.two,
    paddingVertical: Spacing.three,
    paddingLeft: Spacing.three,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    borderRadius: 999,
    paddingHorizontal: Spacing.two + Spacing.one,
    paddingVertical: Spacing.one,
  },
  pillText: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  title: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 20,
    lineHeight: 26,
  },
  body: {
    fontSize: 13,
    lineHeight: 19,
  },
  mascot: {
    alignSelf: 'flex-end',
    width: MASCOT_WIDTH,
    height: MASCOT_WIDTH / MASCOT_ASPECT,
    marginRight: -MASCOT_WIDTH * 0.25,
  },
});
