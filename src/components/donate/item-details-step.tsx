import { StyleSheet, View } from 'react-native';

import { DonationBanner } from '@/components/donate/donation-banner';
import { ExpiryDateField } from '@/components/donate/expiry-date-field';
import { FormField } from '@/components/donate/form-field';
import { OptionToggle } from '@/components/ui/option-toggle';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import type { FoodType } from '@/hooks/use-food-catalog';
import type { DonationDraft } from '@/lib/donations/types';
import type { FieldErrors } from '@/lib/donations/validate';
import { foodPhotoUrl } from '@/lib/food-photos';

type ItemDetailsFieldsProps = {
  draft: DonationDraft;
  errors: FieldErrors;
  onChange: (patch: Partial<DonationDraft>) => void;
};

// Title, best-before date and the sealed confirmation: step 3, and edited in place on the review page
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
      <FormField label="Is the item sealed?" error={errors.sealed}>
        <SealedToggle value={draft.sealed} invalid={!!errors.sealed} onChange={(sealed) => onChange({ sealed })} />
      </FormField>
    </View>
  );
}

const SEALED_OPTIONS = [
  { label: 'No', value: false },
  { label: 'Yes', value: true },
];

// Choosing No is allowed but blocks Continue, since only sealed packages are accepted
function SealedToggle({ value, invalid, onChange }: { value?: boolean; invalid: boolean; onChange: (v: boolean) => void }) {
  return <OptionToggle options={SEALED_OPTIONS} value={value} invalid={invalid} onChange={onChange} />;
}

type ItemDetailsStepProps = ItemDetailsFieldsProps & {
  foodType: FoodType | undefined;
};

// Step 3: a reminder of the chosen food type, then the details
export function ItemDetailsStep({ foodType, ...fields }: ItemDetailsStepProps) {
  return (
    <View style={styles.step}>
      {foodType ? <FoodTypeSummary foodType={foodType} /> : null}
      <ItemDetailsFields {...fields} />
    </View>
  );
}

export function FoodTypeSummary({ foodType }: { foodType: FoodType }) {
  return <DonationBanner foodTypeName={foodType.name} thumbUri={foodPhotoUrl(foodType.photo_path)} />;
}

const styles = StyleSheet.create({
  step: {
    gap: Spacing.four,
  },
  fields: {
    gap: Spacing.four,
  },
});
