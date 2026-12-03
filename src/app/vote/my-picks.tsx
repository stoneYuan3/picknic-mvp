import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { FoodTypeGrid } from '@/components/food/food-type-grid';
import { PageScreen } from '@/components/page-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TopPickCard } from '@/components/vote/top-pick-card';
import { Spacing } from '@/constants/theme';
import { useMyPicks } from '@/hooks/use-my-picks';
import { useTheme } from '@/hooks/use-theme';
import { campusDayLabel } from '@/lib/campus-date';
import { HISTORY_DAYS, topPick } from '@/lib/votes';

// My Picks (new-vote-ui/my-pick.png): the student's votes for the last 30 campus days, grouped by day ("Today",
// "Yesterday", "29 Nov"), newest first. Opened from the Vote page's "My Picks" button. Tiles are display only.
// On top, "Your Top Pick" (draft-2-1202 my-picks.png) once one type has 3+ votes in the last 7 days.
export default function MyPicksScreen() {
  const theme = useTheme();
  const { days, loading, offline, reload } = useMyPicks();
  const top = topPick(days);

  return (
    <PageScreen title="My Picks" fallback="/vote">
      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {offline && days.length > 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            You’re offline. Showing your picks from the last time you were connected.
          </ThemedText>
        ) : null}

        {top ? <TopPickCard name={top.name} /> : null}

        {days.map((day) => (
          <View key={day.date} style={styles.section}>
            <ThemedText style={styles.day}>{campusDayLabel(day.date)}</ThemedText>
            <FoodTypeGrid foodTypes={day.foodTypes} />
          </View>
        ))}

        {days.length === 0 ? (
          loading ? (
            <ActivityIndicator color={theme.primary} style={styles.center} />
          ) : offline ? (
            <View style={styles.empty}>
              <ThemedText themeColor="textSecondary" style={styles.centerText}>
                Couldn’t load your picks. Check your connection.
              </ThemedText>
              <Button title="Try again" variant="secondary" onPress={reload} />
            </View>
          ) : (
            <ThemedText themeColor="textSecondary" style={[styles.centerText, styles.center]}>
              No picks in the last {HISTORY_DAYS} days. Vote for what you’d like in the fridge.
            </ThemedText>
          )
        ) : null}
      </ScrollView>
    </PageScreen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
  },
  section: {
    gap: Spacing.three,
  },
  day: {
    fontSize: 24,
    lineHeight: 32,
  },
  empty: {
    gap: Spacing.three,
    paddingVertical: Spacing.five,
  },
  center: {
    paddingVertical: Spacing.five,
  },
  centerText: {
    textAlign: 'center',
  },
});
