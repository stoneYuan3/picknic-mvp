import { Feather } from '@react-native-vector-icons/feather';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { FoodPhoto } from '@/components/food/food-photo';
import { ThemedText } from '@/components/themed-text';
import { BrandFonts } from '@/constants/theme';
import type { FoodType } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { foodPhotoUrl } from '@/lib/food-photos';

const VOTED_CHECK = require('@/assets/images/ui/vote-check.svg');
const NAME_GRADIENT = ['transparent', 'rgba(0, 0, 0, 0.7)'] as const; // dark fade behind the name (vote-page.png)

function voteLabel(votes: number): string {
  if (votes === 0) return 'No votes';
  return `${votes} ${votes === 1 ? 'vote' : 'votes'}`;
}

type FoodTypeTileProps = {
  foodType: FoodType;
  onPress?: () => void;
  selected?: boolean; // donate flow: the chosen food type
  voted?: boolean; // Vote page: today's pick (yellow check badge, vote-voted.png)
  dimmed?: boolean; // Vote page: the other types once today's vote is in
  votes?: number; // Donation tab: "N votes" pill (donation-page.png), shown only when there are votes
};

// Square Vote-grid tile: food photo filling the tile, name bottom-left
export function FoodTypeTile({ foodType, onPress, selected, voted, dimmed, votes }: FoodTypeTileProps) {
  const theme = useTheme();
  const uri = foodPhotoUrl(foodType.photo_path);

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'image'} // display-only without onPress (My Picks)
      disabled={!onPress}
      accessibilityLabel={
        voted
          ? `${foodType.name}, your pick today`
          : votes !== undefined
            ? `${foodType.name}, ${voteLabel(votes).toLowerCase()}`
            : foodType.name
      }
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: theme.backgroundElement },
        selected && { borderWidth: 3, borderColor: theme.primary },
        pressed && styles.pressed,
      ]}>
      {/* Clipped to the rounded tile; the voted badge is drawn outside it so it can overhang the corner */}
      <View style={[styles.clip, selected && styles.clipSelected]}>
        <FoodPhoto uri={uri} />
        <LinearGradient pointerEvents="none" colors={NAME_GRADIENT} style={styles.gradient} />
        <ThemedText numberOfLines={2} style={styles.name}>
          {foodType.name}
        </ThemedText>
        {selected ? (
          <View style={[styles.check, { backgroundColor: theme.primary }]}>
            <Feather name="check" size={14} color={theme.onPrimary} />
          </View>
        ) : null}
        {/* RN has no reliable greyscale filter on iOS, so the mockup's greyed-out tiles are a cream wash instead */}
        {dimmed ? <View pointerEvents="none" style={[styles.dim, { backgroundColor: theme.background }]} /> : null}
        {/* No badge for a type nobody has voted for yet (designer, 2026-12-10); the label above still says so */}
        {votes !== undefined && votes > 0 && !voted ? (
          <View style={[styles.votes, { backgroundColor: theme.accent }]}>
            <ThemedText style={[styles.votesText, { color: theme.navActive }]}>
              {voteLabel(votes)}
            </ThemedText>
          </View>
        ) : null}
      </View>
      {voted ? (
        <View pointerEvents="none" style={[styles.voted, { backgroundColor: theme.accent }]}>
          <Image source={VOTED_CHECK} style={styles.votedIcon} contentFit="contain" accessible={false} />
        </View>
      ) : null}
    </Pressable>
  );
}

const TILE_RADIUS = 10;

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    aspectRatio: 1 / 1.1,
    borderRadius: TILE_RADIUS,
  },
  // zIndex 0: its own stacking context, so the composited photo inside stays below the badge (iOS Safari)
  clip: {
    ...StyleSheet.absoluteFill,
    zIndex: 0,
    borderRadius: TILE_RADIUS,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  // Inside the 3pt selected border
  clipSelected: {
    borderRadius: TILE_RADIUS - 3,
  },
  // Lower part of the tile, fading to black so the white name reads on light and dark photos alike
  gradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '55%',
  },
  name: {
    color: '#FFFFFF',
    fontFamily: BrandFonts.bold,
    fontSize: 16,
    lineHeight: 19,
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
  dim: {
    ...StyleSheet.absoluteFill,
    opacity: 0.55,
  },
  votes: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  votesText: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 12,
    lineHeight: 18,
  },
  // Borderless yellow circle with the designer's check icon, overhanging the tile's top-right corner. iOS Safari
  // paints the clipped photo layer (a composited layer, as its image fades in) over siblings whatever their
  // zIndex, so on web the badge gets its own compositing layer too (translateZ).
  voted: {
    position: 'absolute',
    zIndex: 1,
    elevation: 1,
    ...(Platform.OS === 'web' ? { transform: 'translateZ(0)' } : null),
    top: -8,
    right: -6,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  votedIcon: {
    width: 18,
    height: 18,
  },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
