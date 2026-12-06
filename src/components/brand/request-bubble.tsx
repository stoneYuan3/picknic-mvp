import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// The floating mascot's line on the Vote and Donation tabs (white outlined bubble, yellow Request button, draft-2
// Donation.png): opens the custom food type ("Request") flow
export function RequestBubble() {
  const theme = useTheme();
  const pathname = usePathname(); // the Request form highlights the tab it was opened from
  return (
    <View style={styles.bubble}>
      <ThemedText type="small" style={{ color: theme.text }}>
        Want an item that isn’t listed?
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Request a food type"
        onPress={() =>
          router.push({ pathname: '/food-type/new', params: { from: pathname.startsWith('/vote') ? 'vote' : 'donate' } })
        }
        hitSlop={6}
        style={({ pressed }) => [styles.button, { backgroundColor: theme.accent }, pressed && styles.pressed]}>
        <ThemedText style={[styles.label, { color: theme.text }]}>Request</ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    alignItems: 'stretch',
    gap: Spacing.one + Spacing.half,
  },
  button: {
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.half,
    borderRadius: 4,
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
