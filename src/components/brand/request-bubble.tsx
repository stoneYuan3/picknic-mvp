import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// The floating mascot's line on the Vote and Donation tabs: opens the custom food type ("Request") flow
export function RequestBubble() {
  const theme = useTheme();
  return (
    <View style={styles.bubble}>
      <ThemedText type="small">Don’t see an item listed?</ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Request a food type"
        onPress={() => router.push('/food-type/new')}
        hitSlop={6}
        style={({ pressed }) => [styles.button, { backgroundColor: theme.primary }, pressed && styles.pressed]}>
        <ThemedText style={[styles.label, { color: theme.onPrimary }]}>Request</ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  button: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: 999,
  },
  pressed: {
    opacity: 0.7,
  },
  label: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 14,
    lineHeight: 20,
  },
});
