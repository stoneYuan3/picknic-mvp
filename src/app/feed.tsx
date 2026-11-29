import { Feather } from '@react-native-vector-icons/feather';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FeedRow } from '@/components/feed-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useFridgeFeed } from '@/hooks/use-fridge-feed';
import { useTheme } from '@/hooks/use-theme';

// Fridge Feed: every listed donation, newest first. Not a tab; opened from Home's "View All".
export default function FeedScreen() {
  const theme = useTheme();
  const { items, photoUrls, loading, error, offline, reload } = useFridgeFeed();

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.fill}>
        <View style={styles.column}>
          <View style={styles.titleRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              hitSlop={8}
              style={styles.back}>
              <Feather name="arrow-left" size={24} color={theme.text} />
            </Pressable>
            <ThemedText type="title">Fridge Feed</ThemedText>
          </View>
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
