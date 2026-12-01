import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { FloatingMascot, MASCOT_CLEARANCE } from '@/components/brand/floating-mascot';
import { RequestBubble } from '@/components/brand/request-bubble';
import { CatalogState } from '@/components/food/catalog-state';
import { CategoryChips } from '@/components/food/category-chips';
import { FoodTypeTile } from '@/components/food/food-type-tile';
import { ScreenHeader } from '@/components/screen-header';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { SearchField } from '@/components/ui/search-field';
import { VoteCountedModal } from '@/components/vote/vote-counted-modal';
import { Spacing } from '@/constants/theme';
import { useCountdownToCampusMidnight } from '@/hooks/use-countdown';
import { categoriesWithTypes, useFoodCatalog, type FoodType } from '@/hooks/use-food-catalog';
import { useTodayVote } from '@/hooks/use-today-vote';

const COLUMNS = 3;
const GAP = 10;

// Pad the last row with empty cells so tiles keep their width
function toGridCells(items: FoodType[]): (FoodType | null)[] {
  const remainder = items.length % COLUMNS;
  return remainder === 0 ? items : [...items, ...Array(COLUMNS - remainder).fill(null)];
}

// Vote (vote-page.png, vote-voted.png, voting notes): food types A–Z with search and category chips; a tile opens
// its food type page, where the vote is cast. Once today's vote is in, the pick comes first with a badge and the
// rest are dimmed until campus midnight. Arriving with ?voted=<id> (right after voting) shows "Vote counted".
export default function VoteScreen() {
  const { voted: justVoted } = useLocalSearchParams<{ voted?: string }>();
  const { categories, foodTypes, loading, error, reload } = useFoodCatalog();
  const { vote, refresh } = useTodayVote();
  const countdown = useCountdownToCampusMidnight(!!vote, refresh);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const listRef = useRef<FlatList<FoodType | null>>(null);

  const pickId = vote?.foodTypeId ?? null;
  const needle = query.trim().toLowerCase();
  const visible = foodTypes
    .filter((t) => (!categoryId || t.category_id === categoryId) && (!needle || t.name.toLowerCase().includes(needle)))
    .sort((a, b) => Number(b.id === pickId) - Number(a.id === pickId)); // today's pick first; the rest stay A–Z

  function seeMyPick() {
    router.setParams({ voted: undefined });
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }

  return (
    <TabScreen>
      <ScreenHeader title="What should go in the fridge next?" subtitle="Top your pick. You get one vote a day." />
      <View style={styles.filters}>
        <SearchField value={query} onChangeText={setQuery} />
        <CategoryChips categories={categoriesWithTypes(categories, foodTypes)} selectedId={categoryId} onSelect={setCategoryId} />
      </View>
      <FlatList
        ref={listRef}
        data={toGridCells(visible)}
        keyExtractor={(item, index) => item?.id ?? `empty-${index}`}
        numColumns={COLUMNS}
        renderItem={({ item }) =>
          item ? (
            <FoodTypeTile
              foodType={item}
              voted={item.id === pickId}
              dimmed={!!vote && item.id !== pickId}
              onPress={() => router.push({ pathname: '/food-type/[id]', params: { id: item.id } })}
            />
          ) : (
            <View style={styles.emptyCell} />
          )
        }
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.grid}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          foodTypes.length === 0 ? (
            <CatalogState loading={loading} error={error} empty={!loading && !error} onRetry={reload} />
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.noMatch}>
              No food types match your search.
            </ThemedText>
          )
        }
      />
      <FloatingMascot bubble={<RequestBubble />} />
      {justVoted ? (
        <VoteCountedModal
          foodType={foodTypes.find((t) => t.id === justVoted)}
          countdown={countdown}
          onSeeMyPick={seeMyPick}
        />
      ) : null}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  filters: {
    gap: Spacing.three,
    paddingBottom: Spacing.three,
  },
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
  noMatch: {
    textAlign: 'center',
    paddingVertical: Spacing.four,
  },
});
