import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { FeedItem } from '@/lib/donations/feed';

type FeedRowProps = {
  item: FeedItem;
  photoUrl: string | undefined;
  onView: () => void;
};

// Fridge feed row (same card as the Donate rows): first food photo, "<nickname> has donated <title>", View
export function FeedRow({ item, photoUrl, onView }: FeedRowProps) {
  const theme = useTheme();
  const nickname = item.nickname ?? 'Someone';

  return (
    <View style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      <View style={[styles.photo, { backgroundColor: theme.backgroundElement }]}>
        {photoUrl && item.photo_path ? (
          <Image
            source={{ uri: photoUrl, cacheKey: item.photo_path }}
            cachePolicy="disk"
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={150}
          />
        ) : null}
      </View>
      <ThemedText numberOfLines={2} style={styles.text}>
        <ThemedText style={styles.strong}>{nickname}</ThemedText> has donated{' '}
        <ThemedText style={styles.strong}>{item.item_name}</ThemedText>
      </ThemedText>
      <Button title="View" onPress={onView} accessibilityLabel={`View ${item.item_name}`} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.two + Spacing.one,
    borderWidth: 1,
    borderRadius: 12,
  },
  photo: {
    width: 56,
    height: 56,
    borderRadius: 10,
    overflow: 'hidden',
  },
  text: {
    flex: 1,
    fontSize: 16,
    lineHeight: 21,
  },
  strong: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 16,
    lineHeight: 21,
  },
});
