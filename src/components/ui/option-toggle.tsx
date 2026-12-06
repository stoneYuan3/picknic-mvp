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

// Side-by-side choices (ui-fix-1206 Donation – Item Details (Step 2) (1).png's No / Yes): the selected option is
// filled teal with a bold label, the others white with a teal outline. Used for "Is the item sealed?".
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
                ? { backgroundColor: theme.primary, borderColor: theme.primary }
                : { backgroundColor: theme.surface, borderColor: invalid ? theme.danger : theme.primary },
            ]}>
            <ThemedText style={[styles.label, selected && styles.labelSelected, { color: theme.text }]}>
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
  labelSelected: {
    fontFamily: BrandFonts.semiBold,
  },
});
