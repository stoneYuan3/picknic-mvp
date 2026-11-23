import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Spacing } from '@/constants/theme';
import type { Allergen } from '@/hooks/use-food-catalog';

type AllergenChipsProps = {
  allergens: Allergen[]; // already in sort_order
  selected: string[];
  onToggle: (code: string) => void;
};

// Optional allergen tags; any number can be selected (spec §5.5)
export function AllergenChips({ allergens, selected, onToggle }: AllergenChipsProps) {
  return (
    <View style={styles.wrap}>
      {allergens.map((allergen) => (
        <Chip
          key={allergen.code}
          label={allergen.label}
          selected={selected.includes(allergen.code)}
          onPress={() => onToggle(allergen.code)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
