import { Feather } from '@react-native-vector-icons/feather';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts } from '@/constants/theme';
import type { FoodType } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { foodPhotoUrl } from '@/lib/food-photos';

const NO_VOTES_BG = '#E4E4E4'; // light grey badge for types nobody has voted for yet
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
  votes?: number; // Donation tab: "N votes" pill (donation-page.png)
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
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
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
      {votes !== undefined && !voted ? (
        <View style={[styles.votes, { backgroundColor: votes > 0 ? theme.accent : NO_VOTES_BG }]}>
          <ThemedText style={[styles.votesText, { color: votes > 0 ? theme.navActive : theme.textSecondary }]}>
            {voteLabel(votes)}
          </ThemedText>
        </View>
      ) : null}
      {voted ? (
        <View style={[styles.voted, { backgroundColor: theme.accent, borderColor: theme.navActive }]}>
          <Feather name="check" size={18} color={theme.navActive} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    aspectRatio: 1 / 1.1,
    borderRadius: 10,
    overflow: 'hidden',
    justifyContent: 'flex-end',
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
  voted: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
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
