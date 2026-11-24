import { useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { AllergenChips } from '@/components/donate/allergen-chips';
import { ExpiryDateField } from '@/components/donate/expiry-date-field';
import { FoodTypeSelect } from '@/components/donate/food-type-select';
import { FormField } from '@/components/donate/form-field';
import { Notice } from '@/components/donate/notice';
import { NutritionSection } from '@/components/donate/nutrition-section';
import { PhotoField } from '@/components/donate/photo-field';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { Allergen, FoodCategory, FoodType } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import type { DonationDraft, NutritionDraft, PhotoKind } from '@/lib/donations/types';
import { validateDraft, type FieldKey } from '@/lib/donations/validate';
import { deletePhoto } from '@/lib/local-db';

type DonationFormProps = {
  draft: DonationDraft;
  onChange: (next: DonationDraft) => void;
  categories: FoodCategory[];
  foodTypes: FoodType[];
  allergens: Allergen[];
  onSubmit: () => void;
  submitting: boolean;
};

// The donation form (spec §4–§7): one scrolling screen, Submit always visible at the bottom
export function DonationForm({ draft, onChange, categories, foodTypes, allergens, onSubmit, submitting }: DonationFormProps) {
  const theme = useTheme();
  const [showErrors, setShowErrors] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const positions = useRef<Partial<Record<FieldKey, number>>>({});

  const foodType = foodTypes.find((t) => t.id === draft.foodTypeId) ?? null;
  const category = categories.find((c) => c.id === foodType?.category_id) ?? null;
  const requireNutritions = foodType ? (category?.require_nutritions ?? null) : null;
  const validation = validateDraft(draft, requireNutritions);
  // Errors appear after the first Submit attempt; a server rejection of the food type shows straight away
  const errors: typeof validation.errors = showErrors
    ? validation.errors
    : draft.serverError?.field === 'foodType'
      ? { foodType: validation.errors.foodType }
      : {};

  const set = (patch: Partial<DonationDraft>) => onChange({ ...draft, ...patch });
  // Remember each field's position (from its layout event) so Submit can scroll to the first error
  function setPosition(key: FieldKey, event: LayoutChangeEvent) {
    positions.current[key] = event.nativeEvent.layout.y;
  }

  const refsOf = (kind: PhotoKind) => draft.photos.filter((p) => p.kind === kind).map((p) => p.ref);
  const photoHandlers = (kind: PhotoKind) => ({
    onAdd: (ref: string) => set({ photos: [...draft.photos, { ref, kind }] }),
    onReplace: (oldRef: string, newRef: string) => {
      void deletePhoto(oldRef);
      set({ photos: draft.photos.map((p) => (p.ref === oldRef ? { ref: newRef, kind } : p)) });
    },
    onRemove: (ref: string) => {
      void deletePhoto(ref);
      set({ photos: draft.photos.filter((p) => p.ref !== ref) });
    },
  });

  // A scan fills nutrition and pre-selects OFF's allergens on top of the donor's own picks; it never unselects.
  // Codes missing from the allergens table are dropped so submit_donation's foreign key can't fail.
  function handleAutofill(nutrition: NutritionDraft, offCodes: string[]) {
    const known = offCodes.filter((code) => allergens.some((a) => a.code === code));
    if (known.length === 0) return set({ nutrition });
    set({ nutrition, allergenCodes: [...new Set([...draft.allergenCodes, ...known])], allergensFromOff: true });
  }

  function handleSubmit() {
    if (validation.firstInvalid) {
      setShowErrors(true);
      const y = positions.current[validation.firstInvalid] ?? 0;
      scrollRef.current?.scrollTo({ y: Math.max(0, y - Spacing.three), animated: true });
      return;
    }
    onSubmit();
  }

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>
          {draft.serverError && draft.serverError.field === null ? (
            <View style={[styles.banner, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="small" themeColor="danger">
                {draft.serverError.message}
              </ThemedText>
            </View>
          ) : null}

          <View onLayout={(e) => setPosition('itemName', e)}>
            <TextField
              label="Title *"
              value={draft.itemName}
              onChangeText={(itemName) => set({ itemName })}
              placeholder="What are you donating?"
              error={errors.itemName}
              maxLength={100}
            />
          </View>

          <FormField label="Food type" required error={errors.foodType} onLayout={(e) => setPosition('foodType', e)}>
            <FoodTypeSelect
              categories={categories}
              foodTypes={foodTypes}
              selectedId={draft.foodTypeId}
              invalid={!!errors.foodType}
              onSelect={(foodTypeId) =>
                set({ foodTypeId, serverError: draft.serverError?.field === 'foodType' ? null : draft.serverError })
              }
            />
          </FormField>

          <FormField label="Food photos" required helper="1–2 photos of the item." error={errors.foodPhotos} onLayout={(e) => setPosition('foodPhotos', e)}>
            <PhotoField refs={refsOf('food')} max={2} invalid={!!errors.foodPhotos} {...photoHandlers('food')} />
          </FormField>

          <FormField label="Nutrition facts photo" helper="Optional: a photo of the Nutrition Facts table.">
            <PhotoField refs={refsOf('nutrition_label')} max={1} {...photoHandlers('nutrition_label')} />
          </FormField>

          <FormField label="Expiry date photo" required error={errors.expiryPhoto} onLayout={(e) => setPosition('expiryPhoto', e)}>
            <PhotoField refs={refsOf('expiry')} max={1} invalid={!!errors.expiryPhoto} {...photoHandlers('expiry')} />
          </FormField>

          <FormField
            label="Expiry date"
            required
            helper="Use the expiry or best-before date printed on the package."
            error={errors.expiresOn}
            onLayout={(e) => setPosition('expiresOn', e)}>
            <ExpiryDateField value={draft.expiresOn} invalid={!!errors.expiresOn} onChange={(expiresOn) => set({ expiresOn })} />
          </FormField>

          <FormField label="Allergens" helper="Tap any allergens listed on the package.">
            <AllergenChips
              allergens={allergens}
              selected={draft.allergenCodes}
              onToggle={(code) =>
                set({
                  allergenCodes: draft.allergenCodes.includes(code)
                    ? draft.allergenCodes.filter((c) => c !== code)
                    : [...draft.allergenCodes, code],
                })
              }
            />
            {draft.allergensFromOff ? <Notice text="Pre-selected from Open Food Facts – check the package." /> : null}
          </FormField>

          <NutritionSection
            value={draft.nutrition}
            onChange={(nutrition) => set({ nutrition })}
            required={requireNutritions}
            validation={validation.nutrition}
            showErrors={showErrors}
            error={errors.nutrition}
            onLayout={(e) => setPosition('nutrition', e)}
            onAutofill={handleAutofill}
          />
        </View>
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: theme.surface, borderTopColor: theme.line }]}>
        <View style={styles.footerInner}>
          <Button title="Submit donation" loading={submitting} onPress={handleSubmit} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.five,
  },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.four,
  },
  banner: {
    padding: Spacing.three,
    borderRadius: 10,
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
  },
  footerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
});
