import { Feather } from '@react-native-vector-icons/feather';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts } from '@/constants/theme';
import type { FoodType } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { foodPhotoUrl } from '@/lib/food-photos';

type FoodTypeTileProps = {
  foodType: FoodType;
  onPress?: () => void; // voting hooks in here later
  selected?: boolean; // donate flow: the chosen food type
};

// Square Vote-grid tile: food photo filling the tile, name bottom-left
export function FoodTypeTile({ foodType, onPress, selected }: FoodTypeTileProps) {
  const theme = useTheme();
  const uri = foodPhotoUrl(foodType.photo_path);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={foodType.name}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: theme.backgroundElement },
        selected && { borderWidth: 3, borderColor: theme.primary },
        pressed && styles.pressed,
      ]}>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
      <ThemedText numberOfLines={2} style={[styles.name, { color: '#1A1A18' }]}>
        {foodType.name}
      </ThemedText>
      {selected ? (
        <View style={[styles.check, { backgroundColor: theme.primary }]}>
          <Feather name="check" size={14} color={theme.onPrimary} />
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
