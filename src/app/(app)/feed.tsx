import { router } from 'expo-router';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { FeedRow } from '@/components/feed-row';
import { ScreenHeader } from '@/components/screen-header';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useFridgeFeed } from '@/hooks/use-fridge-feed';
import { useTheme } from '@/hooks/use-theme';

// Fridge feed: donations that haven't expired, newest first
export default function FeedScreen() {
  const theme = useTheme();
  const { items, photoUrls, loading, error, offline, reload } = useFridgeFeed();

  return (
    <TabScreen>
      <ScreenHeader title="Fridge feed" subtitle="Recent donations." />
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
              <Button title="Donate food" variant="secondary" onPress={() => router.push('/donation/new')} />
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
                <Button title="Donate food" onPress={() => router.push('/donation/new')} />
              </>
            )}
          </View>
        }
      />
    </TabScreen>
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
