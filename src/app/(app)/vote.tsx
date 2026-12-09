import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { FloatingMascot, MASCOT_CLEARANCE } from '@/components/brand/floating-mascot';
import { RequestBubble } from '@/components/brand/request-bubble';
import { CatalogState } from '@/components/food/catalog-state';
import { CategoryChips } from '@/components/food/category-chips';
import { FoodTypeTile } from '@/components/food/food-type-tile';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { SearchField } from '@/components/ui/search-field';
import { PicksLockedModal } from '@/components/vote/picks-locked-modal';
import { VoteConfirmedToast } from '@/components/vote/vote-confirmed-toast';
import { VotesLeft } from '@/components/vote/votes-left';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useCountdownToCampusMidnight } from '@/hooks/use-countdown';
import { categoriesWithTypes, useFoodCatalog, type FoodType } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { useTodayVote } from '@/hooks/use-today-vote';

const COLUMNS = 3;
const GAP = 10;
const WORDMARK = require('@/assets/images/ui/picknic-wordmark.svg'); // ui-fix-1206 picknic.svg (vector)
const WORDMARK_WIDTH = 130;
const WORDMARK_ASPECT = 134 / 36; // the SVG's viewBox

// Pad the last row with empty cells so tiles keep their width
function toGridCells(items: FoodType[]): (FoodType | null)[] {
  const remainder = items.length % COLUMNS;
  return remainder === 0 ? items : [...items, ...Array(COLUMNS - remainder).fill(null)];
}

// Vote (new-vote-ui/Voting*.png): food types A–Z with search and category chips; a tile opens its food type page,
// where a vote is cast. 3 votes a day, each for a different type: today's picks come first with a badge, and once all
// 3 are in the rest are dimmed until campus midnight. Arriving with ?voted=<id>&left=<n> (right after voting) shows
// "Vote confirmed" while votes remain, or "All 3 picks locked" after the last one ("View my picks" opens My Picks).
export default function VoteScreen() {
  const { voted: justVoted, left: leftParam } = useLocalSearchParams<{ voted?: string; left?: string }>();
  const { categories, foodTypes, loading, error, reload } = useFoodCatalog();
  const theme = useTheme();
  const { picks, left, refresh } = useTodayVote();
  const countdown = useCountdownToCampusMidnight(left === 0, refresh);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const listRef = useRef<FlatList<FoodType | null>>(null);

  const needle = query.trim().toLowerCase();
  const visible = foodTypes
    .filter((t) => (!categoryId || t.category_id === categoryId) && (!needle || t.name.toLowerCase().includes(needle)))
    .sort((a, b) => Number(picks.includes(b.id)) - Number(picks.includes(a.id))); // today's picks first, rest A–Z

  // The vote count travels with the navigation, so the message is right even before today's picks reload
  const justLeft = leftParam !== undefined ? Number(leftParam) : left;

  function closeVoteMessage() {
    router.setParams({ voted: undefined, left: undefined });
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }

  // "View my picks" in the locked modal: clear the params first so the modal isn't back when the user returns
  function viewMyPicks() {
    router.setParams({ voted: undefined, left: undefined });
    router.push('/vote/my-picks');
  }

  return (
    <TabScreen>
      {/* Pinned, compact header like the Donation tab's (draft-2-1202): only the grid scrolls */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Image
            source={WORDMARK}
            style={{ width: WORDMARK_WIDTH, height: WORDMARK_WIDTH / WORDMARK_ASPECT }}
            contentFit="contain"
            accessibilityRole="image"
            accessibilityLabel="Picknic"
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/vote/my-picks')}
            style={({ pressed }) => [styles.myPicks, { backgroundColor: theme.primary }, pressed && styles.pressed]}>
            <ThemedText style={styles.myPicksText}>My Picks</ThemedText>
          </Pressable>
        </View>
        <ThemedText style={styles.question}>What should go in the fridge next?</ThemedText>
        <ThemedText style={styles.subtitle} numberOfLines={2}>
          Top your pick. You get 3 votes a day.
        </ThemedText>
        <VotesLeft used={picks.length} />
        <View style={styles.search}>
          <SearchField value={query} onChangeText={setQuery} />
        </View>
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
              voted={picks.includes(item.id)}
              dimmed={left === 0 && !picks.includes(item.id)}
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
      <FloatingMascot bubble={<RequestBubble />} bubbleVariant="outline" />
      {justVoted && justLeft > 0 ? <VoteConfirmedToast left={justLeft} onClose={closeVoteMessage} /> : null}
      {justVoted && justLeft === 0 ? (
        <PicksLockedModal
          picks={(picks.includes(justVoted) ? picks : [...picks, justVoted]).map((id) => foodTypes.find((t) => t.id === id))}
          countdown={countdown}
          onClose={closeVoteMessage}
          onViewPicks={viewMyPicks}
        />
      ) : null}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  // Same metrics as the Donation tab's header
  header: {
    gap: Spacing.one,
    paddingTop: Spacing.three, // every screen starts Spacing.three below the top safe area
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 15 - Spacing.one, // 15px to the question, as sampled in Figma (the header's gap adds Spacing.one)
  },
  question: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 18,
    lineHeight: 24,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  search: {
    paddingTop: Spacing.one,
  },
  grid: {
    gap: GAP,
    paddingTop: Spacing.two,
    paddingBottom: MASCOT_CLEARANCE,
  },
  gridRow: {
    gap: GAP,
  },
  emptyCell: {
    flex: 1,
  },
  // Teal pill in the header's top-right, as in Voting.png
  myPicks: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + Spacing.half,
    borderRadius: 10,
  },
  myPicksText: {
    fontFamily: BrandFonts.medium,
    fontSize: 16,
    lineHeight: 22,
  },
  pressed: {
    opacity: 0.8,
  },
  noMatch: {
    textAlign: 'center',
    paddingVertical: Spacing.four,
  },
});
