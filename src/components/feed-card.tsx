import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type FeedCardProps = {
  title: string; // e.g. "Oat Milk donated"
  meta: string; // e.g. "A student · Yesterday"
};

// One donation record in the Fridge feed, matching the prototype's .feed card
export function FeedCard({ title, meta }: FeedCardProps) {
  const theme = useTheme();

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      <ThemedText style={styles.title}>{title}</ThemedText>
      <ThemedText themeColor="textSecondary">{meta}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.two + Spacing.one,
    gap: 2,
  },
  title: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 17,
  },
});
