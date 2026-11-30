import { router } from 'expo-router';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { FeedRow } from '@/components/feed-row';
import { PageScreen } from '@/components/page-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useFridgeFeed } from '@/hooks/use-fridge-feed';
import { useTheme } from '@/hooks/use-theme';

// Fridge Feed: every listed donation, newest first. Not a tab; opened from Home's "View All".
export default function FeedScreen() {
  const theme = useTheme();
  const { items, photoUrls, loading, error, offline, reload } = useFridgeFeed();

  return (
    <PageScreen title="Fridge Feed" fallback="/">
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <FeedRow
            item={item}
            photoUrl={item.photo_path ? photoUrls[item.photo_path] : undefined}
            onView={() => router.push({ pathname: '/donation/[id]', params: { id: item.id } })}
          />
        )}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          items.length > 0 ? (
            <View style={styles.header}>
              {offline ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Offline: showing the saved feed.
                </ThemedText>
              ) : null}
              <Button title="Donate food" variant="secondary" onPress={() => router.navigate('/donate')} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            {loading ? (
              <ActivityIndicator color={theme.primary} />
            ) : error ? (
              <>
                <ThemedText themeColor="textSecondary" style={styles.emptyText}>
                  {error}
                </ThemedText>
                <Button title="Try again" variant="secondary" onPress={reload} />
              </>
            ) : (
              <>
                <ThemedText themeColor="textSecondary" style={styles.emptyText}>
                  No donations yet. Be the first!
                </ThemedText>
                <Button title="Donate food" onPress={() => router.navigate('/donate')} />
              </>
            )}
          </View>
        }
      />
    </PageScreen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.two + Spacing.one,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.four,
  },
  header: {
    gap: Spacing.two,
    alignItems: 'flex-start',
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.five,
  },
  emptyText: {
    textAlign: 'center',
  },
});
