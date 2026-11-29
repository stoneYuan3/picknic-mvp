import { useState } from 'react';
import { FlatList, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { CatalogState } from '@/components/food/catalog-state';
import { FoodTypeTile } from '@/components/food/food-type-tile';
import { ThemedText } from '@/components/themed-text';
import { SearchField } from '@/components/ui/search-field';
import { Spacing } from '@/constants/theme';
import type { FoodType } from '@/hooks/use-food-catalog';

const COLUMNS = 3;
const GAP = 10;

type FoodTypePickerProps = {
  foodTypes: FoodType[];
  selectedId?: string | null;
  onSelect: (foodType: FoodType) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
};

// Pad the last row with empty cells so tiles keep their width
function toGridCells(items: FoodType[]): (FoodType | null)[] {
  const remainder = items.length % COLUMNS;
  return remainder === 0 ? items : [...items, ...Array(COLUMNS - remainder).fill(null)];
}

// Step 1 of donating (and the Donate tab): a search field over a grid of food types, filtered by name
export function FoodTypePicker({ foodTypes, selectedId, onSelect, loading, error, onRetry, contentStyle }: FoodTypePickerProps) {
  const [query, setQuery] = useState('');

  const needle = query.trim().toLowerCase();
  const visible = needle ? foodTypes.filter((t) => t.name.toLowerCase().includes(needle)) : foodTypes;
  const catalogEmpty = foodTypes.length === 0;

  return (
    <View style={styles.fill}>
      <SearchField value={query} onChangeText={setQuery} placeholder="Search food types" />

      <FlatList
        data={toGridCells(visible)}
        keyExtractor={(item, index) => item?.id ?? `empty-${index}`}
        numColumns={COLUMNS}
        renderItem={({ item }) =>
          item ? (
            <FoodTypeTile foodType={item} selected={item.id === selectedId} onPress={() => onSelect(item)} />
          ) : (
            <View style={styles.emptyCell} />
          )
        }
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={[styles.grid, contentStyle]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          catalogEmpty ? (
            <CatalogState loading={!!loading} error={error ?? null} empty={!loading && !error} onRetry={onRetry ?? (() => {})} />
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.noMatch}>
              No food types match “{query.trim()}”.
            </ThemedText>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    gap: Spacing.three,
  },
  grid: {
    gap: GAP,
    paddingBottom: Spacing.four,
  },
  gridRow: {
    gap: GAP,
  },
  emptyCell: {
    flex: 1,
  },
  noMatch: {
    textAlign: 'center',
    paddingVertical: Spacing.four,
  },
});
