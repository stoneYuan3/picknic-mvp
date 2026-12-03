import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

const PLACEHOLDER = require('@/assets/images/ui/empty-item-placeholder-mascot.png');
const PLACEHOLDER_ASPECT = 108 / 86; // source image size

// A food type's photo filling its parent (absolute fill; the parent sets the size, radius and overflow). Types
// without a photo (most official ones, food catalogue v2) show the grey mascot on light teal instead.
export function FoodPhoto({ uri }: { uri: string | null | undefined }) {
  const theme = useTheme();

  if (uri) return <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />;
  return (
    <View style={[StyleSheet.absoluteFill, styles.placeholder, { backgroundColor: theme.photoPlaceholder }]}>
      <Image source={PLACEHOLDER} style={styles.mascot} contentFit="contain" accessible={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascot: {
    width: '55%',
    maxWidth: 160,
    aspectRatio: PLACEHOLDER_ASPECT,
  },
});
