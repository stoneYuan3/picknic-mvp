import { Feather } from '@react-native-vector-icons/feather';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import type { FoodCategory } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';

type CategoryChipsProps = {
  categories: FoodCategory[];
  selectedId: string | null; // null = All
  onSelect: (categoryId: string | null) => void;
};

// Horizontal filter chips: "All" plus one per category
export function CategoryChips({ categories, selectedId, onSelect }: CategoryChipsProps) {
  const options = [{ id: null, name: 'All' }, ...categories];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroller}
      contentContainerStyle={styles.row}>
      {options.map((option) => (
        <Chip
          key={option.id ?? 'all'}
          label={option.name}
          selected={selectedId === option.id}
          onPress={() => onSelect(option.id)}
        />
      ))}
    </ScrollView>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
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
      <ThemedText style={[styles.label, { color }, selected && styles.labelSelected]}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // ScrollView defaults to flexGrow/flexShrink 1, which made the row (and chips) fill the screen height
  scroller: {
    flexGrow: 0,
    flexShrink: 0,
  },
  row: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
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
