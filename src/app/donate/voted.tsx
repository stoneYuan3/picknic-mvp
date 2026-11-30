import { Feather } from '@react-native-vector-icons/feather';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FoodTypeGrid } from '@/components/food/food-type-grid';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useFoodCatalog } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { useVoteCounts } from '@/hooks/use-vote-counts';
import { byVotes } from '@/lib/votes';

// "View more" from the Donation tab (donation-student-also-voted-for.png): every food type students voted for,
// most voted first. Tapping one starts the donate flow with it filled in.
export default function VotedTypesScreen() {
  const theme = useTheme();
  const { foodTypes } = useFoodCatalog();
  const votes = useVoteCounts();
  const voted = byVotes(foodTypes, votes);

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.fill}>
        <View style={styles.column}>
          <View style={styles.titleRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/donate'))}
              hitSlop={8}
              style={styles.back}>
              <Feather name="arrow-left" size={24} color={theme.text} />
            </Pressable>
            <ThemedText type="title">Students Voted For</ThemedText>
          </View>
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
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
  },
  back: {
    width: 44,
    height: 44,
    justifyContent: 'center',
  },
  list: {
    paddingBottom: Spacing.five,
  },
  empty: {
    textAlign: 'center',
    paddingVertical: Spacing.five,
  },
});
