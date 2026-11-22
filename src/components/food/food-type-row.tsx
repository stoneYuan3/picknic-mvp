import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { BrandFonts, Spacing } from '@/constants/theme';
import type { FoodType } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { foodPhotoUrl } from '@/lib/food-photos';

type FoodTypeRowProps = {
  foodType: FoodType;
  onDonate: () => void;
};

// Donate-list row: photo and name on the left, Donate button on the right
export function FoodTypeRow({ foodType, onDonate }: FoodTypeRowProps) {
  const theme = useTheme();
  const uri = foodPhotoUrl(foodType.photo_path);

  return (
    <View style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      <View style={[styles.photo, { backgroundColor: theme.backgroundElement }]}>
        {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
      </View>
      <ThemedText numberOfLines={2} style={styles.name}>
        {foodType.name}
      </ThemedText>
      <Button title="Donate" onPress={onDonate} accessibilityLabel={`Donate ${foodType.name}`} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.two + Spacing.one,
    borderWidth: 1,
    borderRadius: 12,
  },
  photo: {
    width: 56,
    height: 56,
    borderRadius: 10,
    overflow: 'hidden',
  },
  name: {
    flex: 1,
    fontFamily: BrandFonts.semiBold,
    fontSize: 17,
    lineHeight: 22,
  },
});
