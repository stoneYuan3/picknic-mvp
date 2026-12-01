import { ScrollView, StyleSheet } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Spacing } from '@/constants/theme';
import type { FoodCategory } from '@/hooks/use-food-catalog';

type CategoryChipsProps = {
  categories: FoodCategory[];
  selectedId: string | null; // null = All
  onSelect: (categoryId: string | null) => void;
  leading?: { id: string; name: string }[]; // extra chips before "All" (e.g. the Donation tab's Student Choice)
  showAll?: boolean; // false when picking a category rather than filtering (custom food type details)
};

// Horizontal filter chips: optional leading chips, then "All", then one per category
export function CategoryChips({ categories, selectedId, onSelect, leading = [], showAll = true }: CategoryChipsProps) {
  const options: { id: string | null; name: string }[] = [
    ...leading,
    ...(showAll ? [{ id: null, name: 'All' }] : []),
    ...categories,
  ];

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
