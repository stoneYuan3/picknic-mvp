import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const CLOCK = require('@/assets/images/ui/all-caught-up-bell.svg');

// Home's Quick Pick when nothing is close to its best-before date (draft-2 Home.png)
export function AllCaughtUpCard() {
  const theme = useTheme();

  return (
    <View style={[styles.card, { borderColor: theme.primary, backgroundColor: theme.primarySoft }]}>
      <Image source={CLOCK} style={styles.clock} contentFit="contain" accessible={false} />
      <View style={styles.text}>
        <ThemedText style={styles.title}>All Caught up!</ThemedText>
        <ThemedText style={styles.body}>Everything is fresh! Check back later for items that need rescuing.</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
    paddingHorizontal: Spacing.three,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  clock: {
    width: 87,
    height: 60,
  },
  text: {
    flex: 1,
    gap: Spacing.one,
  },
  title: {
    fontFamily: BrandFonts.bold,
    fontSize: 20,
    lineHeight: 26,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
});
