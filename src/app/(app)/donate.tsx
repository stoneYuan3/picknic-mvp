import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet } from 'react-native';

import { CatalogState } from '@/components/food/catalog-state';
import { CategoryChips } from '@/components/food/category-chips';
import { FoodTypeRow } from '@/components/food/food-type-row';
import { ScreenHeader } from '@/components/screen-header';
import { TabScreen } from '@/components/tab-screen';
import { Spacing } from '@/constants/theme';
import { useFoodCatalog } from '@/hooks/use-food-catalog';

// Donate: pick a food type, then fill in the donate form with that type pre-filled
export default function DonateScreen() {
  const { categories, foodTypes, loading, error, reload } = useFoodCatalog();
  const [categoryId, setCategoryId] = useState<string | null>(null);

  const visible = categoryId ? foodTypes.filter((t) => t.category_id === categoryId) : foodTypes;

  return (
    <TabScreen>
      <ScreenHeader title="Donate food" subtitle="Choose what you're bringing to the fridge." />
      <CategoryChips categories={categories} selectedId={categoryId} onSelect={setCategoryId} />
      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <FoodTypeRow
            foodType={item}
            onDonate={() =>
              router.push({ pathname: '/donation/new', params: { foodTypeId: item.id } })
            }
          />
        )}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <CatalogState loading={loading} error={error} empty={!loading && !error} onRetry={reload} />
        }
      />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.two + Spacing.one,
    paddingTop: Spacing.one,
    paddingBottom: Spacing.four,
  },
});
