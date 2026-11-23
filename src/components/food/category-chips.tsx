import { ScrollView, StyleSheet } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Spacing } from '@/constants/theme';
import type { FoodCategory } from '@/hooks/use-food-catalog';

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
});
