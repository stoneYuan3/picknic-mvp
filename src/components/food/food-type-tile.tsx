import { Image } from 'expo-image';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts } from '@/constants/theme';
import type { FoodType } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { foodPhotoUrl } from '@/lib/food-photos';

type FoodTypeTileProps = {
  foodType: FoodType;
  onPress?: () => void; // voting hooks in here later
};

// Square Vote-grid tile: food photo filling the tile, name bottom-left
export function FoodTypeTile({ foodType, onPress }: FoodTypeTileProps) {
  const theme = useTheme();
  const uri = foodPhotoUrl(foodType.photo_path);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={foodType.name}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: theme.backgroundElement },
        pressed && styles.pressed,
      ]}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
      <ThemedText numberOfLines={2} style={[styles.name, { color: '#1A1A18' }]}>
        {foodType.name}
      </ThemedText>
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
  // Icons have light backgrounds in both themes, so the label stays dark ink
  name: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 14,
    lineHeight: 17,
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
});
