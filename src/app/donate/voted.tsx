import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { CatalogState } from '@/components/food/catalog-state';
import { FoodTypeGrid } from '@/components/food/food-type-grid';
import { PageScreen } from '@/components/page-screen';
import { Spacing } from '@/constants/theme';
import { useFoodCatalog } from '@/hooks/use-food-catalog';
import { useVoteCounts } from '@/hooks/use-vote-counts';
import { beginAttempt, track } from '@/lib/study';
import { rankByVotes } from '@/lib/votes';

// "View more" from the Donation tab's Students Also Voted For: every food type, most voted first, then A–Z, whatever
// its vote count, without vote pills. Tapping one starts the donate flow with it filled in.
export default function VotedTypesScreen() {
  const { foodTypes, loading, error, reload } = useFoodCatalog();
  const { counts: votes } = useVoteCounts();

  return (
    <PageScreen title="Students Voted For" fallback="/donate">
      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {foodTypes.length > 0 ? (
          <FoodTypeGrid
            foodTypes={rankByVotes(foodTypes, votes)}
            onSelect={(foodType) => {
              beginAttempt(); // user-test tracking (src/lib/study.ts)
              track('donate_start', { foodTypeId: foodType.id, source: 'view_more' });
              router.push({ pathname: '/donation/new', params: { foodTypeId: foodType.id } });
            }}
          />
        ) : (
          <CatalogState loading={loading} error={error} empty={!loading && !error} onRetry={reload} />
        )}
      </ScrollView>
    </PageScreen>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: Spacing.five,
  },
});
