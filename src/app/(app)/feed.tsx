import { router } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { FeedCard } from '@/components/feed-card';
import { ScreenHeader } from '@/components/screen-header';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';

type FeedItem = { id: string; title: string; meta: string };

// Fridge feed: recent donations. TODO(donate-form phase): load from the donations table once it exists
const donations: FeedItem[] = [];

export default function FeedScreen() {
  return (
    <TabScreen>
      <ScreenHeader title="Fridge feed" subtitle="Recent donations." />
      <FlatList
        data={donations}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <FeedCard title={item.title} meta={item.meta} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <ThemedText themeColor="textSecondary" style={styles.emptyText}>
              No donations yet. Be the first!
            </ThemedText>
            <Button title="Donate food" onPress={() => router.push('/donation/new')} />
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
  empty: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.five,
  },
  emptyText: {
    textAlign: 'center',
  },
});
