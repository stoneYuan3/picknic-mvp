import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Dashed "+ Share Another Item" on Item Details: another package of the same food type, starting at its photo
export function ShareAnotherButton({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, { borderColor: theme.primary, backgroundColor: theme.primarySoft }, pressed && styles.pressed]}>
      <ThemedText style={styles.label}>+ Share Another Item</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 64,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: BrandFonts.medium,
    fontSize: 20,
    lineHeight: 28,
  },
  pressed: {
    opacity: 0.7,
  },
});
