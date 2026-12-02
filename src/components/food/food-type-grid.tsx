import { StyleSheet, View } from 'react-native';

import { FoodTypeTile } from '@/components/food/food-type-tile';
import { PlaceholderTile } from '@/components/ui/placeholder-tile';
import type { FoodType } from '@/hooks/use-food-catalog';

const COLUMNS = 3;
const GAP = 10;
const TILE_ASPECT = 1 / 1.1; // matches FoodTypeTile

type FoodTypeGridProps = {
  foodTypes: FoodType[];
  votes?: Record<string, number>; // when set, each tile shows its "N votes" pill
  onSelect?: (foodType: FoodType) => void; // left out: display-only tiles (My Picks)
  slots?: number; // when set, empty slots up to this count show the mascot placeholder instead of staying blank
};

// A plain 3-column grid of food type tiles for use inside a ScrollView (the lists are short, so no virtualising);
// the last row is padded so tiles keep their width
export function FoodTypeGrid({ foodTypes, votes, onSelect, slots = 0 }: FoodTypeGridProps) {
  const cells: (FoodType | 'placeholder')[] = [...foodTypes];
  while (cells.length < slots) cells.push('placeholder');
  const rows: (FoodType | 'placeholder' | null)[][] = [];
  for (let i = 0; i < cells.length; i += COLUMNS) {
    const row: (FoodType | 'placeholder' | null)[] = cells.slice(i, i + COLUMNS);
    while (row.length < COLUMNS) row.push(null);
    rows.push(row);
  }

  return (
    <View style={styles.grid}>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((foodType, c) =>
            foodType === 'placeholder' ? (
              <PlaceholderTile key={`placeholder-${c}`} aspectRatio={TILE_ASPECT} />
            ) : foodType ? (
              <FoodTypeTile
                key={foodType.id}
                foodType={foodType}
                votes={votes ? (votes[foodType.id] ?? 0) : undefined}
                onPress={onSelect ? () => onSelect(foodType) : undefined}
              />
            ) : (
              <View key={`blank-${c}`} style={styles.blank} />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: GAP,
  },
  row: {
    flexDirection: 'row',
    gap: GAP,
  },
  blank: {
    flex: 1,
  },
});
