import { Feather } from '@react-native-vector-icons/feather';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StaticNavBar } from '@/components/app-tabs';
import { FormField } from '@/components/donate/form-field';
import { PhotoStep, type PhotoStepHandle } from '@/components/donate/photo-step';
import { StepProgress } from '@/components/donate/step-progress';
import { CategoryChips } from '@/components/food/category-chips';
import { FoodPhoto } from '@/components/food/food-photo';
import { FoodTypeFieldModal } from '@/components/food/food-type-field-modal';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { BrandFonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { refreshFoodCatalog, useFoodCatalog, type FoodCategory } from '@/hooks/use-food-catalog';
import { useStoredPhoto } from '@/hooks/use-stored-photo';
import { useTheme } from '@/hooks/use-theme';
import { foodPhotoUrl } from '@/lib/food-photos';
import {
  createFoodType,
  DEFAULT_DONATION_STANDARD,
  FoodTypeError,
  foodTypeErrors,
  NAME_MAX,
  PACK_SIZE_MAX,
  parseCalories,
  STANDARD_MAX,
  type FoodTypeInput,
} from '@/lib/food-types';
import { deletePhoto } from '@/lib/local-db';

type Step = 1 | 2 | 3 | 4; // photo, details, review, confirmation
const STEP_COUNT = 4;

const emptyInput = (): FoodTypeInput => ({
  name: '',
  categoryId: null,
  donationStandard: DEFAULT_DONATION_STANDARD,
  packageSize: '',
  calories: '',
});

// Request a food type (custom food types, opened from the mascot's "Request" on the Vote and Donation tabs): the
// donate flow's look, in 4 steps: one photo (camera or gallery), the details, a review (like the donate flow's),
// then a confirmation with Home / Add More. Needs internet: the type is created on "Confirm Request" and is live
// for everyone straight away.
// Plan: #doc/claude-plans/custom-food-types.md
export default function RequestFoodTypeScreen() {
  // The tab the Request button was pressed on, highlighted in the nav bar
  const { from } = useLocalSearchParams<{ from?: string }>();
  const theme = useTheme();
  const { categories, foodTypes } = useFoodCatalog();
  const photoStep = useRef<PhotoStepHandle>(null);
  const [step, setStep] = useState<Step>(1);
  const [photoRef, setPhotoRef] = useState<string | null>(null);
  const [input, setInput] = useState<FoodTypeInput>(emptyInput);
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ input: FoodTypeInput; photoPath: string } | null>(null);
  const localPhoto = useStoredPhoto(photoRef); // the review shows the photo before it's uploaded
  const [editing, setEditing] = useState<'packageSize' | 'calories' | null>(null); // the review's open popup

  // Leaving through a nav-bar tab skips leave(): delete the unsubmitted photo on unmount too. The form starts over
  // on every visit, so nothing else is kept. After "Confirm Request" photoRef is null (uploaded, deleted locally).
  const unsentPhoto = useRef<string | null>(null);
  useEffect(() => {
    unsentPhoto.current = photoRef;
  }, [photoRef]);
  useEffect(
    () => () => {
      if (unsentPhoto.current) void deletePhoto(unsentPhoto.current);
    },
    [],
  );

  const errors = step === 2 && showErrors ? foodTypeErrors(input, foodTypes) : {};

  function update(patch: Partial<FoodTypeInput>) {
    setInput((current) => ({ ...current, ...patch }));
    setSubmitError(null);
  }

  function capture(ref: string) {
    if (photoRef && photoRef !== ref) void deletePhoto(photoRef);
    setPhotoRef(ref);
  }

  function leave() {
    if (router.canGoBack()) router.back(); // the unmount cleanup deletes the unsubmitted photo
    else router.replace('/donate');
  }

  // Back is hidden on the confirmation, so this never steps back from a created type
  function back() {
    if (step > 1) setStep((step - 1) as Step);
    else leave();
  }

  function review() {
    if (Object.keys(foodTypeErrors(input, foodTypes)).length > 0) {
      setShowErrors(true);
      return;
    }
    setStep(3);
  }

  async function submit() {
    if (!photoRef) {
      setStep(1);
      return;
    }
    if (Object.keys(foodTypeErrors(input, foodTypes)).length > 0) {
      setShowErrors(true);
      setStep(2);
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const { photoPath } = await createFoodType({ ...input, photoRef });
      setPhotoRef(null); // uploaded and deleted locally
      setCreated({ input, photoPath });
      setStep(4);
      refreshFoodCatalog();
    } catch (e) {
      setSubmitError(e instanceof FoodTypeError ? e.message : 'Couldn’t add the food type. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function addMore() {
    setInput(emptyInput());
    setCreated(null);
    setShowErrors(false);
    setSubmitError(null);
    setStep(1);
  }

  return (
    <ThemedView style={styles.fill}>
      {/* The nav bar handles the bottom safe area */}
      <SafeAreaView style={styles.form} edges={['top']}>
        <View style={styles.header}>
          <View style={styles.headerRow}>
            {step !== 4 ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} hitSlop={8} style={styles.headerSide}>
                <Feather name="chevron-left" size={24} color={theme.text} />
                <ThemedText style={styles.backLabel}>Back</ThemedText>
              </Pressable>
            ) : (
              <View style={styles.headerSide} />
            )}
            <ThemedText style={styles.headerTitle}>Request Food Type</ThemedText>
            <View style={styles.headerSide} />
          </View>
          <StepProgress count={STEP_COUNT} current={step} />
        </View>

        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={[styles.body, step === 1 && styles.bodyFill]}
            keyboardShouldPersistTaps="handled">
            {step === 1 ? (
              <>
                <Heading
                  title="Photo of Item"
                  helper="Take or choose a photo that shows what this food looks like. Everyone will see it on the Vote and Donation pages."
                />
                <PhotoStep ref={photoStep} kind="food" fill photoRef={photoRef} onCapture={capture} />
              </>
            ) : step === 2 ? (
              <>
                <Heading title="Item Details" helper="Tell us about the food you’d like to see in the fridge." />
                <TextField
                  label="Food type name"
                  value={input.name}
                  onChangeText={(name) => update({ name })}
                  placeholder="e.g. Tofu, Rice Noodles…"
                  error={errors.name}
                  maxLength={NAME_MAX}
                />
                <FormField label="Category" error={errors.category}>
                  <CategoryChips
                    categories={categories}
                    showAll={false}
                    selectedId={input.categoryId}
                    onSelect={(categoryId) => update({ categoryId })}
                  />
                </FormField>
                <TextField
                  label="Pack size (optional)"
                  value={input.packageSize}
                  onChangeText={(packageSize) => update({ packageSize })}
                  placeholder="e.g. 1 tub (500 g)"
                  error={errors.packageSize}
                  maxLength={PACK_SIZE_MAX}
                />
                <TextField
                  label="Calories per serving (optional)"
                  value={input.calories}
                  onChangeText={(calories) => update({ calories: calories.replace(/[^0-9]/g, '') })}
                  placeholder="e.g. 200"
                  error={errors.calories}
                  keyboardType="number-pad"
                  inputMode="numeric"
                  maxLength={4}
                />
                <TextField
                  label="Donation standard"
                  value={input.donationStandard}
                  onChangeText={(donationStandard) => update({ donationStandard })}
                  error={errors.donationStandard}
                  maxLength={STANDARD_MAX}
                  multiline
                  style={styles.multiline}
                />
              </>
            ) : step === 3 ? (
              <>
                <Heading title="Review your request" helper="One last look before it’s added for everyone." />
                <FoodTypeCard
                  name={input.name.trim()}
                  photoUri={localPhoto}
                  {...cardValues(input, categories)}
                  onEditPackSize={() => setEditing('packageSize')}
                  onEditCalories={() => setEditing('calories')}
                />
                {editing === 'packageSize' ? (
                  <FoodTypeFieldModal
                    title="Edit pack size"
                    label="Pack size (optional)"
                    value={input.packageSize}
                    placeholder="e.g. 1 tub (500 g)"
                    maxLength={PACK_SIZE_MAX}
                    validate={(packageSize) => foodTypeErrors({ ...input, packageSize }, foodTypes).packageSize}
                    onSave={(packageSize) => update({ packageSize })}
                    onClose={() => setEditing(null)}
                  />
                ) : editing === 'calories' ? (
                  <FoodTypeFieldModal
                    title="Edit calories"
                    label="Calories per serving (optional)"
                    value={input.calories}
                    placeholder="e.g. 200"
                    sanitize={(text) => text.replace(/[^0-9]/g, '')}
                    keyboardType="number-pad"
                    inputMode="numeric"
                    maxLength={4}
                    validate={(calories) => foodTypeErrors({ ...input, calories }, foodTypes).calories}
                    onSave={(calories) => update({ calories })}
                    onClose={() => setEditing(null)}
                  />
                ) : null}
              </>
            ) : created ? (
              <>
                <View style={styles.doneHeading}>
                  <ThemedText style={styles.stepTitle}>Food Type Added</ThemedText>
                  <ThemedText style={[styles.stepHelper, styles.center]}>
                    Students can now vote for it, and donors can find it on the Donation tab.
                  </ThemedText>
                </View>
                <FoodTypeCard
                  name={created.input.name.trim()}
                  photoUri={foodPhotoUrl(created.photoPath)}
                  {...cardValues(created.input, categories)}
                />
              </>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <View style={styles.footerInner}>
              {step === 1 ? (
                <>
                  {photoRef ? (
                    <Button title="Use This Photo" onPress={() => setStep(2)} />
                  ) : (
                    // Calls takePhoto inside the tap, like the donate flow's step 1
                    <Button title="Take Photo" icon="camera" onPress={() => photoStep.current?.takePhoto()} />
                  )}
                  <Button
                    title="Choose from Gallery"
                    icon="image"
                    variant="secondary"
                    onPress={() => photoStep.current?.chooseFromLibrary()}
                  />
                </>
              ) : step === 2 ? (
                <Button title="Continue" onPress={review} />
              ) : step === 3 ? (
                <>
                  {submitError ? (
                    <ThemedText type="small" themeColor="danger" style={styles.center}>
                      {submitError}
                    </ThemedText>
                  ) : null}
                  <Button title="Confirm Request" loading={submitting} onPress={submit} />
                </>
              ) : (
                <View style={styles.actions}>
                  <View style={styles.action}>
                    <Button title="Home" variant="secondary" onPress={() => router.replace('/')} />
                  </View>
                  <View style={styles.action}>
                    <Button title="Add More" onPress={addMore} />
                  </View>
                </View>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
      {/* Interactive: a tab leaves the form at once; nothing is created until "Confirm Request" */}
      <StaticNavBar active={from === 'vote' ? 'vote' : 'donate'} />
    </ThemedView>
  );
}

function Heading({ title, helper }: { title: string; helper: string }) {
  return (
    <View style={styles.stepHeading}>
      <ThemedText style={styles.stepTitle}>{title}</ThemedText>
      <ThemedText style={styles.stepHelper}>{helper}</ThemedText>
    </View>
  );
}

// The card's detail values, shared by the review (before submitting) and the confirmation
function cardValues(input: FoodTypeInput, categories: FoodCategory[]) {
  return {
    category: categories.find((c) => c.id === input.categoryId)?.name ?? '—',
    packageSize: input.packageSize.trim() || '—',
    calories: parseCalories(input.calories)?.toString() ?? '—',
    donationStandard: input.donationStandard.trim(),
  };
}

type FoodTypeCardProps = {
  name: string;
  photoUri: string | null;
  category: string;
  packageSize: string;
  calories: string;
  donationStandard: string;
  onEditPackSize?: () => void; // review only: absent = read-only (confirmation)
  onEditCalories?: () => void;
};

// Summary in the review card's style (donation-card.tsx): photo + name, then the detail rows. Edit links appear
// only where the review passes a handler.
function FoodTypeCard({
  name,
  photoUri,
  category,
  packageSize,
  calories,
  donationStandard,
  onEditPackSize,
  onEditCalories,
}: FoodTypeCardProps) {
  const theme = useTheme();
  const rows = [
    { label: 'Category', value: category },
    { label: 'Pack size', value: packageSize, onEdit: onEditPackSize },
    { label: 'Calories', value: calories, onEdit: onEditCalories },
    { label: 'Donation standard', value: donationStandard },
  ];
  return (
    <View style={[styles.card, { borderColor: theme.primary, backgroundColor: theme.surface }]}>
      <View style={[styles.cardHeader, { backgroundColor: theme.inputFill }]}>
        <View style={[styles.thumb, { backgroundColor: theme.backgroundElement }]}>
          <FoodPhoto uri={photoUri} />
        </View>
        <View style={styles.cardHeaderText}>
          <ThemedText type="small">New food type</ThemedText>
          <ThemedText style={styles.cardName} numberOfLines={2}>
            {name}
          </ThemedText>
        </View>
      </View>
      <View>
        {rows.map((row, index) => (
          <View
            key={row.label}
            style={[styles.row, index < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.inputFill }]}>
            <ThemedText style={[styles.rowLabel, { color: theme.primaryText }]}>{row.label}</ThemedText>
            <View style={styles.valueSide}>
              <ThemedText style={styles.rowValue}>{row.value}</ThemedText>
              {row.onEdit ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${row.label.toLowerCase()}`}
                  onPress={row.onEdit}
                  hitSlop={8}>
                  <ThemedText style={[styles.edit, { color: theme.primaryText }]}>Edit</ThemedText>
                </Pressable>
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const HEADER_SIDE = 88; // the Back button's width, mirrored on the right so the title stays centred

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  header: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
  },
  headerSide: {
    width: HEADER_SIDE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  backLabel: {
    fontSize: 18,
    lineHeight: 24,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: BrandFonts.semiBold,
    fontSize: 20,
    lineHeight: 28,
  },
  body: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.four,
  },
  stepHeading: {
    gap: Spacing.two,
  },
  doneHeading: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.three,
  },
  stepTitle: {
    fontFamily: BrandFonts.bold,
    fontSize: 26,
    lineHeight: 34,
  },
  stepHelper: {
    fontSize: 16,
    lineHeight: 24,
  },
  center: {
    textAlign: 'center',
  },
  multiline: {
    borderRadius: 20,
    minHeight: 96,
    textAlignVertical: 'top',
  },
  // 24px above the nav bar's teal top (Figma); the buttons are drawn over the active tab's bump (form's zIndex).
  // No background, so the active tab's icon shows through the padding
  footer: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two + Spacing.one,
    paddingBottom: Spacing.four,
  },
  // Above StaticNavBar, its later sibling, so the footer buttons cover the bump
  form: {
    flex: 1,
    zIndex: 1,
  },
  // Step 1: the content fills the screen so the photo frame can take what's left (PhotoStep's fill)
  bodyFill: {
    flexGrow: 1,
  },
  footerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.three,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  action: {
    flex: 1,
  },
  card: {
    borderWidth: 2,
    borderRadius: 16,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.two + Spacing.one,
    borderRadius: 12,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    overflow: 'hidden',
  },
  cardHeaderText: {
    flex: 1,
  },
  cardName: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 20,
    lineHeight: 26,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  rowLabel: {
    fontFamily: BrandFonts.medium,
    fontSize: 16,
    lineHeight: 22,
  },
  // The value and its Edit link, as in donation-card.tsx
  valueSide: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  edit: {
    fontFamily: BrandFonts.medium,
    fontSize: 16,
    lineHeight: 22,
    textDecorationLine: 'underline',
  },
  rowValue: {
    flexShrink: 1,
    fontFamily: BrandFonts.semiBold,
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'right',
  },
});
