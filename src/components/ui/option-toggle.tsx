import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type OptionToggleProps<T> = {
  options: { label: string; value: T }[];
  value: T | null | undefined;
  invalid?: boolean;
  onChange: (value: T) => void;
};

// Side-by-side choices (donation-item-details.png's No / Yes): the selected option is filled dark, the others
// outlined. Used for "Is the item sealed?" and a custom food type's dietary type.
export function OptionToggle<T extends string | boolean>({ options, value, invalid, onChange }: OptionToggleProps<T>) {
  const theme = useTheme();
  return (
    <View style={styles.toggle} accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.value)}
            style={[
              styles.option,
              selected
                ? { backgroundColor: theme.text, borderColor: theme.text }
                : { backgroundColor: theme.surface, borderColor: invalid ? theme.danger : theme.line },
            ]}>
            <ThemedText style={[styles.label, { color: selected ? theme.background : theme.textSecondary }]}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  option: {
    flex: 1,
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
  },
  label: {
    fontFamily: BrandFonts.medium,
    fontSize: 17,
    lineHeight: 22,
    textAlign: 'center',
  },
});
