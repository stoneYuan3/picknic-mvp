import { Feather } from '@react-native-vector-icons/feather';
import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DonationReview } from '@/components/donate/donation-review';
import { FoodTypePicker } from '@/components/donate/food-type-picker';
import { ItemDetailsStep } from '@/components/donate/item-details-step';
import { PhotoStep } from '@/components/donate/photo-step';
import { StepProgress } from '@/components/donate/step-progress';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useFoodCatalog } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { isEmptyDraft, PHOTO_STEP_KIND, photoOf, STEP_COPY, STEPS, withPhoto, type Step } from '@/lib/donations/steps';
import type { DonationDraft } from '@/lib/donations/types';
import { enqueueDrafts } from '@/lib/donations/upload-queue';
import { firstIncompleteStep, stepErrors, type FieldErrors } from '@/lib/donations/validate';
import { preloadLabelModel } from '@/lib/label-classifier';
import { deleteDraft, deletePhoto, listDrafts, putDraft } from '@/lib/local-db';

function createDraft(foodTypeId: string | null): DonationDraft {
  const now = Date.now();
  return {
    id: randomUUID(), // also the donation id, so a retried upload can't create a duplicate
    itemName: '',
    foodTypeId,
    expiresOn: null,
    photos: [],
    serverError: null,
    createdAt: now,
    updatedAt: now,
  };
}

const byCreation = (a: DonationDraft, b: DonationDraft) => (a.createdAt ?? a.updatedAt) - (b.createdAt ?? b.updatedAt);

type Position = { kind: 'step'; index: number; step: Step } | { kind: 'review' };
type Phase = { kind: 'loading' } | { kind: 'prompt'; existing: DonationDraft[] } | { kind: 'flow' };

// Where to pick up a sitting: the first missing step of the first unfinished item, else the review page
function resumePosition(items: DonationDraft[]): Position {
  for (const [index, item] of items.entries()) {
    const step = firstIncompleteStep(item);
    if (step) return { kind: 'step', index, step };
  }
  return { kind: 'review' };
}

// Step-by-step donate flow: 5 steps per item, "Add Another Item" for more, then one review page for the sitting.
// Every item is a local draft saved on each change, so the whole flow works offline and survives closing.
// Opened from the Donate tab (food type chosen, starts at step 2), the Fridge feed (step 1), or a rejected
// upload reopened from Profile (draftId: straight to the review page).
export default function NewDonationScreen() {
  const { foodTypeId, draftId } = useLocalSearchParams<{ foodTypeId?: string; draftId?: string }>();
  const theme = useTheme();
  const { foodTypes, loading: catalogLoading, error: catalogError, reload } = useFoodCatalog();
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [items, setItems] = useState<DonationDraft[]>([]);
  const [position, setPosition] = useState<Position>({ kind: 'review' });
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const saveTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  // The label check model loads while the donor is on steps 1–2, so it's warm by the Nutrition Facts step
  useEffect(() => {
    preloadLabelModel();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const existing = (await listDrafts()).sort(byCreation);
      if (cancelled) return;
      if (draftId && existing.length) {
        begin(existing, { kind: 'review' }); // a reopened upload: fix it on the review page
      } else if (existing.length) {
        setPhase({ kind: 'prompt', existing });
      } else {
        startFresh();
      }
    })();
    return () => {
      cancelled = true;
    };
    // startFresh/begin only read the route params, which are this effect's dependencies
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId, foodTypeId]);

  function begin(next: DonationDraft[], at: Position) {
    setItems(next);
    setPosition(at);
    setShowErrors(false);
    setPhase({ kind: 'flow' });
  }

  function startFresh() {
    const draft = createDraft(foodTypeId ?? null);
    void putDraft(draft);
    begin([draft], { kind: 'step', index: 0, step: draft.foodTypeId ? 2 : 1 });
  }

  async function startOver(existing: DonationDraft[]) {
    for (const old of existing) await discardDraft(old);
    startFresh();
  }

  async function discardDraft(draft: DonationDraft) {
    const timer = saveTimers.current.get(draft.id);
    if (timer) clearTimeout(timer);
    saveTimers.current.delete(draft.id);
    await Promise.all(draft.photos.map((p) => deletePhoto(p.ref)));
    await deleteDraft(draft.id);
  }

  // Save each item on every change (debounced per item), photos included, so nothing is lost offline
  function updateItem(next: DonationDraft) {
    const stamped = { ...next, updatedAt: Date.now() };
    setItems((current) => current.map((item) => (item.id === stamped.id ? stamped : item)));
    const timers = saveTimers.current;
    const pending = timers.get(stamped.id);
    if (pending) clearTimeout(pending);
    timers.set(
      stamped.id,
      setTimeout(() => {
        timers.delete(stamped.id);
        void putDraft(stamped);
      }, 300),
    );
  }

  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace('/donate');
  }

  function goTo(next: Position) {
    setShowErrors(false);
    setPosition(next);
  }

  // ---------- step navigation ----------
  const current = position.kind === 'step' ? items[position.index] : undefined;
  const step = position.kind === 'step' ? position.step : null;
  const errors: FieldErrors = current && step && showErrors ? stepErrors(current, step) : {};

  function stepComplete(): boolean {
    if (!current || !step) return false;
    if (Object.keys(stepErrors(current, step)).length === 0) return true;
    setShowErrors(true);
    return false;
  }

  function next() {
    if (position.kind !== 'step' || !stepComplete()) return;
    goTo(position.step < 5 ? { ...position, step: (position.step + 1) as Step } : { kind: 'review' });
  }

  function addAnother() {
    if (position.kind !== 'step' || !stepComplete()) return;
    const draft = createDraft(null);
    void putDraft(draft);
    setItems((list) => [...list, draft]);
    goTo({ kind: 'step', index: items.length, step: 1 });
  }

  async function back() {
    if (position.kind === 'review') {
      goTo({ kind: 'step', index: items.length - 1, step: 5 });
      return;
    }
    if (position.step > 1) {
      goTo({ ...position, step: (position.step - 1) as Step });
      return;
    }
    if (position.index === 0) {
      leave(); // drafts stay saved for next time
      return;
    }
    // Step 1 of a later item: drop it if nothing was entered, then return to the previous item's details
    const item = items[position.index];
    if (isEmptyDraft(item)) {
      setItems((list) => list.filter((d) => d.id !== item.id));
      void discardDraft(item);
    }
    goTo({ kind: 'step', index: position.index - 1, step: 5 });
  }

  function capturePhoto(kind: NonNullable<(typeof PHOTO_STEP_KIND)[Step]>, ref: string) {
    if (!current) return;
    const { draft, removed } = withPhoto(current, kind, ref);
    removed.forEach((old) => void deletePhoto(old));
    updateItem(draft);
  }

  // ---------- review ----------
  async function removeItem(id: string) {
    const item = items.find((d) => d.id === id);
    if (!item) return;
    setItems((list) => list.filter((d) => d.id !== id));
    await discardDraft(item);
  }

  async function confirm() {
    setSubmitting(true);
    saveTimers.current.forEach((timer) => clearTimeout(timer));
    saveTimers.current.clear();
    await enqueueDrafts(items);
    setSubmitting(false);
    router.dismissTo('/profile'); // shows them under "Pending uploads" until each upload succeeds
  }

  // ---------- render ----------
  const kind = step ? PHOTO_STEP_KIND[step] : undefined;
  const copy = step ? STEP_COPY[step] : null;

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <ThemedText type="subtitle">Donate Item</ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close (your items are saved)"
              onPress={leave}
              style={styles.close}>
              <Feather name="x" size={24} color={theme.text} />
            </Pressable>
          </View>
          {phase.kind === 'flow' && step ? <StepProgress count={STEPS.length} current={step} /> : null}
        </View>

        {phase.kind === 'loading' ? <ActivityIndicator color={theme.primary} style={styles.loading} /> : null}

        {phase.kind === 'prompt' ? (
          <View style={styles.prompt}>
            <ThemedText type="title">
              You have {phase.existing.length === 1 ? 'an unfinished item' : `${phase.existing.length} unfinished items`}
            </ThemedText>
            <ThemedText themeColor="textSecondary">
              {phase.existing.map((d) => d.itemName.trim() || 'Untitled item').join(', ')} · last edited{' '}
              {new Date(Math.max(...phase.existing.map((d) => d.updatedAt))).toLocaleString()}
            </ThemedText>
            <Button title="Continue" onPress={() => begin(phase.existing, resumePosition(phase.existing))} />
            <Button title="Start over" variant="secondary" onPress={() => startOver(phase.existing)} />
          </View>
        ) : null}

        {phase.kind === 'flow' && position.kind === 'review' ? (
          <DonationReview
            items={items}
            foodTypes={foodTypes}
            onChange={updateItem}
            onRemove={removeItem}
            onBack={back}
            onConfirm={confirm}
            submitting={submitting}
          />
        ) : null}

        {phase.kind === 'flow' && current && step && copy ? (
          <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={styles.stepHeading}>
              <ThemedText type="subtitle">{copy.title}</ThemedText>
              {copy.helper ? <ThemedText themeColor="textSecondary">{copy.helper}</ThemedText> : null}
              {items.length > 1 ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Item {position.kind === 'step' ? position.index + 1 : ''} of {items.length}
                </ThemedText>
              ) : null}
            </View>

            {step === 1 ? (
              <View style={[styles.body, styles.fill]}>
                <FoodTypePicker
                  foodTypes={foodTypes}
                  selectedId={current.foodTypeId}
                  loading={catalogLoading}
                  error={catalogError}
                  onRetry={reload}
                  onSelect={(foodType) => {
                    updateItem({
                      ...current,
                      foodTypeId: foodType.id,
                      serverError: current.serverError?.field === 'foodType' ? null : current.serverError,
                    });
                    goTo({ kind: 'step', index: position.kind === 'step' ? position.index : 0, step: 2 });
                  }}
                />
                {errors.foodType ? (
                  <ThemedText type="small" themeColor="danger">
                    {errors.foodType}
                  </ThemedText>
                ) : null}
              </View>
            ) : (
              <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
                {kind ? (
                  <PhotoStep
                    key={`${current.id}-${kind}`}
                    kind={kind}
                    photoRef={photoOf(current, kind)}
                    onCapture={(ref) => capturePhoto(kind, ref)}
                    error={errors.foodPhoto ?? errors.nutritionPhoto ?? errors.ingredientsPhoto}
                  />
                ) : (
                  <ItemDetailsStep
                    draft={current}
                    foodType={foodTypes.find((t) => t.id === current.foodTypeId)}
                    errors={errors}
                    onChange={(patch) => updateItem({ ...current, ...patch })}
                  />
                )}
              </ScrollView>
            )}

            <View style={[styles.footer, { backgroundColor: theme.surface, borderTopColor: theme.line }]}>
              <View style={styles.footerInner}>
                <View style={styles.footerRow}>
                  <View style={styles.footerButton}>
                    <Button title="Back" variant="secondary" onPress={back} />
                  </View>
                  <View style={styles.footerButton}>
                    <Button title="Continue" onPress={next} />
                  </View>
                </View>
                {step === 5 ? <Button title="Add Another Item" variant="secondary" onPress={addAnother} /> : null}
              </View>
            </View>
          </KeyboardAvoidingView>
        ) : null}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  header: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  close: {
    width: 44,
    height: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  loading: {
    marginTop: Spacing.five,
  },
  prompt: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.four,
    gap: Spacing.three,
  },
  stepHeading: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  body: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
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
    gap: Spacing.two,
  },
  footerRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  footerButton: {
    flex: 1,
  },
});
