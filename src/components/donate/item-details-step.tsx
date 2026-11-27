import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ExpiryDateField } from '@/components/donate/expiry-date-field';
import { FormField } from '@/components/donate/form-field';
import { ThemedText } from '@/components/themed-text';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import type { FoodType } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import type { DonationDraft } from '@/lib/donations/types';
import type { FieldErrors } from '@/lib/donations/validate';
import { foodPhotoUrl } from '@/lib/food-photos';

type ItemDetailsFieldsProps = {
  draft: DonationDraft;
  errors: FieldErrors;
  onChange: (patch: Partial<DonationDraft>) => void;
};

// Title and best-before date: step 5, and edited in place on the review page
export function ItemDetailsFields({ draft, errors, onChange }: ItemDetailsFieldsProps) {
  return (
    <View style={styles.fields}>
      <TextField
        label="Food item name"
        value={draft.itemName}
        onChangeText={(itemName) => onChange({ itemName })}
        placeholder="e.g. Chips, Pasta, Bread…"
        error={errors.itemName}
        maxLength={100}
      />
      <FormField
        label="Best-before date"
        helper="Use the best-before or expiry date printed on the package."
        error={errors.expiresOn}>
        <ExpiryDateField value={draft.expiresOn} invalid={!!errors.expiresOn} onChange={(expiresOn) => onChange({ expiresOn })} />
      </FormField>
    </View>
  );
}

type ItemDetailsStepProps = ItemDetailsFieldsProps & {
  foodType: FoodType | undefined;
};

// Step 5: a reminder of the chosen food type, then the title and date
export function ItemDetailsStep({ foodType, ...fields }: ItemDetailsStepProps) {
  return (
    <View style={styles.step}>
      {foodType ? <FoodTypeSummary foodType={foodType} /> : null}
      <ItemDetailsFields {...fields} />
    </View>
  );
}

export function FoodTypeSummary({ foodType }: { foodType: FoodType }) {
  const theme = useTheme();
  const uri = foodPhotoUrl(foodType.photo_path);
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View style={[styles.thumb, { backgroundColor: theme.backgroundSelected }]}>
        {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      </View>
      <View style={styles.cardText}>
        <ThemedText type="small" themeColor="textSecondary">
          Your donation
        </ThemedText>
        <ThemedText type="smallBold">{foodType.name}</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  step: {
    gap: Spacing.four,
  },
  fields: {
    gap: Spacing.four,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 12,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    overflow: 'hidden',
  },
  cardText: {
    gap: Spacing.half,
  },
});
