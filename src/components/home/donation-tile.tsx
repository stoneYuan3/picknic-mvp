import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { FeedItem } from '@/lib/donations/feed';

type DonationTileProps = {
  item: FeedItem;
  photoUrl?: string;
  caption?: string; // e.g. "Best before Dec 3"
  onPress?: () => void;
};

// Square Home tile: the donation's first food photo with its name over a dark band
export function DonationTile({ item, photoUrl, caption, onPress }: DonationTileProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={caption ? `${item.item_name}, ${caption}` : item.item_name}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { backgroundColor: theme.backgroundElement }, pressed && styles.pressed]}>
      {photoUrl && item.photo_path ? (
        <Image
          source={{ uri: photoUrl, cacheKey: item.photo_path }}
          cachePolicy="disk"
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
        />
      ) : null}
      <View style={styles.band}>
        <ThemedText numberOfLines={2} style={styles.name}>
          {item.item_name}
        </ThemedText>
        {caption ? (
          <ThemedText numberOfLines={1} style={styles.caption}>
            {caption}
          </ThemedText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // flexBasis/minWidth 0: every cell in a row gets the same width, whatever its content (ui-fix-1205)
  tile: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    aspectRatio: 1,
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  // Photos vary, so the label sits on a dark band to stay readable
  band: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  name: {
    color: '#FFFFFF',
    fontFamily: BrandFonts.semiBold,
    fontSize: 13,
    lineHeight: 16,
  },
  caption: {
    color: '#FFFFFF',
    fontFamily: BrandFonts.regular,
    fontSize: 11,
    lineHeight: 14,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
});
