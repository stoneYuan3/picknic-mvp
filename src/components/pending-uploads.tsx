import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useUploadQueue } from '@/hooks/use-upload-queue';
import type { QueueItem } from '@/lib/donations/types';
import { discardQueueItem, reopenQueueItem, retryItem } from '@/lib/donations/upload-queue';

const STATUS_LABEL: Record<QueueItem['status'], string> = {
  pending: 'Pending upload',
  expired: 'Expired',
  needs_attention: 'Needs attention',
};

// Queued donations (spec §8.2 "Pending upload" with "Retry now"); a stand-in for My Donations for now
export function PendingUploads() {
  const items = useUploadQueue();
  if (items.length === 0) return null;

  return (
    <View style={styles.section}>
      <ThemedText type="subtitle">Pending uploads</ThemedText>
      {items.map((item) => (
        <PendingCard key={item.id} item={item} />
      ))}
    </View>
  );
}

function PendingCard({ item }: { item: QueueItem }) {
  const theme = useTheme();

  async function reopen() {
    const draftId = await reopenQueueItem(item);
    router.push({ pathname: '/donation/new', params: { draftId } });
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      <View style={styles.titleRow}>
        <ThemedText style={styles.title} numberOfLines={1}>
          {item.draft.itemName.trim() || 'Untitled donation'}
        </ThemedText>
        <View style={[styles.badge, { borderColor: item.status === 'pending' ? theme.line : theme.danger }]}>
          <ThemedText type="small" themeColor={item.status === 'pending' ? 'textSecondary' : 'danger'}>
            {STATUS_LABEL[item.status]}
          </ThemedText>
        </View>
      </View>
      {item.message ? <ThemedText themeColor="textSecondary">{item.message}</ThemedText> : null}
      <View style={styles.actions}>
        {item.status === 'pending' ? <Button title="Retry now" variant="secondary" onPress={() => retryItem(item)} /> : null}
        {item.status === 'needs_attention' ? <Button title="Open draft" onPress={reopen} /> : null}
        {item.status !== 'pending' ? (
          <Button title="Delete" variant="secondary" onPress={() => discardQueueItem(item)} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.three,
  },
  card: {
    gap: Spacing.two,
    padding: Spacing.two + Spacing.one,
    borderWidth: 1,
    borderRadius: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  title: {
    flex: 1,
    fontFamily: BrandFonts.semiBold,
    fontSize: 17,
  },
  badge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: Spacing.two,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
