import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { FoodTypeGrid } from '@/components/food/food-type-grid';
import { PageScreen } from '@/components/page-screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useFoodCatalog } from '@/hooks/use-food-catalog';
import { useVoteCounts } from '@/hooks/use-vote-counts';
import { byVotes } from '@/lib/votes';

// "View more" from the Donation tab (donation-student-also-voted-for.png): every food type students voted for,
// most voted first. Tapping one starts the donate flow with it filled in.
export default function VotedTypesScreen() {
  const { foodTypes } = useFoodCatalog();
  const { counts: votes } = useVoteCounts();
  const voted = byVotes(foodTypes, votes);

  return (
    <PageScreen title="Students Voted For" fallback="/donate">
      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {voted.length > 0 ? (
          <FoodTypeGrid
            foodTypes={voted}
            votes={votes}
            onSelect={(foodType) => router.push({ pathname: '/donation/new', params: { foodTypeId: foodType.id } })}
          />
        ) : (
          <ThemedText themeColor="textSecondary" style={styles.empty}>
            No votes yet today.
          </ThemedText>
        )}
      </ScrollView>
    </PageScreen>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: Spacing.five,
  },
  empty: {
    textAlign: 'center',
    paddingVertical: Spacing.five,
  },
});
