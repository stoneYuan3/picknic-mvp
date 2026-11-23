import { Feather } from '@react-native-vector-icons/feather';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

// Selectable chip from the prototype: outlined, brand-filled with a check when selected
export function Chip({ label, selected, onPress }: ChipProps) {
  const theme = useTheme();
  const color = selected ? theme.onPrimary : theme.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected
          ? { backgroundColor: theme.primary, borderColor: theme.primary }
          : { borderColor: theme.line },
        pressed && styles.pressed,
      ]}>
      {selected ? <Feather name="check" size={16} color={color} /> : null}
      <ThemedText style={[styles.label, { color }, selected && styles.labelSelected]}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  label: {
    fontFamily: BrandFonts.medium,
    fontSize: 16,
    lineHeight: 20,
  },
  labelSelected: {
    fontFamily: BrandFonts.semiBold,
  },
  pressed: {
    opacity: 0.7,
  },
});
