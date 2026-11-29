import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { FloatingMascot, MASCOT_CLEARANCE } from '@/components/brand/floating-mascot';
import { CatalogState } from '@/components/food/catalog-state';
import { CategoryChips } from '@/components/food/category-chips';
import { FoodTypeTile } from '@/components/food/food-type-tile';
import { ScreenHeader } from '@/components/screen-header';
import { TabScreen } from '@/components/tab-screen';
import { Spacing } from '@/constants/theme';
import { useFoodCatalog, type FoodType } from '@/hooks/use-food-catalog';

const COLUMNS = 3;
const GAP = 10;

// Pad the last row with empty cells so tiles keep their width
function toGridCells(items: FoodType[]): (FoodType | null)[] {
  const remainder = items.length % COLUMNS;
  return remainder === 0 ? items : [...items, ...Array(COLUMNS - remainder).fill(null)];
}

// Vote: voting comes in step 2 of the UI overhaul; for now it browses food types A–Z
export default function VoteScreen() {
  const { categories, foodTypes, loading, error, reload } = useFoodCatalog();
  const [categoryId, setCategoryId] = useState<string | null>(null);

  const visible = categoryId ? foodTypes.filter((t) => t.category_id === categoryId) : foodTypes;

  return (
    <TabScreen>
      <ScreenHeader
        title="What should go in the fridge next?"
        subtitle="Voting opens soon. Browse what students can request."
      />
      <CategoryChips categories={categories} selectedId={categoryId} onSelect={setCategoryId} />
      <FlatList
        data={toGridCells(visible)}
        keyExtractor={(item, index) => item?.id ?? `empty-${index}`}
        numColumns={COLUMNS}
        renderItem={({ item }) => (item ? <FoodTypeTile foodType={item} /> : <View style={styles.emptyCell} />)}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.grid}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <CatalogState loading={loading} error={error} empty={!loading && !error} onRetry={reload} />
        }
      />
      <FloatingMascot />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: GAP,
    paddingTop: Spacing.one,
    paddingBottom: MASCOT_CLEARANCE,
  },
  gridRow: {
    gap: GAP,
  },
  emptyCell: {
    flex: 1,
  },
});
