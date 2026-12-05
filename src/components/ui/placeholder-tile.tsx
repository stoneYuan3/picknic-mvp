import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const MASCOT = require('@/assets/images/ui/empty-item-placeholder-mascot.png');

type PlaceholderTileProps = {
  caption?: string;
  aspectRatio?: number; // width / height, to line up with the real tiles beside it
};

// Fills an empty grid slot (draft-2 Home.png): the grey mascot in a dashed light-teal frame
export function PlaceholderTile({ caption, aspectRatio = 1 }: PlaceholderTileProps) {
  const theme = useTheme();

  return (
    <View
      accessible={!!caption}
      accessibilityLabel={caption}
      style={[styles.tile, { aspectRatio, borderColor: theme.primary, backgroundColor: theme.primarySoft }]}>
      <Image source={MASCOT} style={styles.mascot} contentFit="contain" accessible={false} />
      {caption ? (
        <ThemedText style={styles.caption} numberOfLines={2}>
          {caption}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // flexBasis/minWidth 0: the caption mustn't widen it past the real tiles beside it
  tile: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    padding: Spacing.two,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  mascot: {
    width: '60%',
    aspectRatio: 108 / 86, // source image size
  },
  caption: {
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'center',
  },
});
