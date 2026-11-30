import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Dashed "+ Share Another Item" on Item Details: saves this item and starts the next one in the same sitting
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
