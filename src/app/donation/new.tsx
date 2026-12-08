import { Feather } from '@react-native-vector-icons/feather';
import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StaticNavBar } from '@/components/app-tabs';
import { DonationReview } from '@/components/donate/donation-review';
import { EditStepModal } from '@/components/donate/edit-step-modal';
import { ItemDetailsStep } from '@/components/donate/item-details-step';
import { LabelPhotosStep } from '@/components/donate/label-photos-step';
import { PhotoStep, type PhotoStepHandle } from '@/components/donate/photo-step';
import { ShareAnotherButton } from '@/components/donate/share-another-button';
import { DONATION_GRADIENTS, StepProgress } from '@/components/donate/step-progress';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { BrandFonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { useFoodCatalog } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { isEmptyDraft, photoOf, STEP_COPY, STEPS, withPhoto, type PhotoStepKind, type Step } from '@/lib/donations/steps';
import type { DonationDraft } from '@/lib/donations/types';
import { enqueueDrafts } from '@/lib/donations/upload-queue';
import { stepErrors, type FieldErrors } from '@/lib/donations/validate';
import { preloadLabelModel } from '@/lib/label-classifier';
import { deleteDraft, deletePhoto, listDrafts, putDraft } from '@/lib/local-db';
import { attemptOpen, endAttempt, track } from '@/lib/study';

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

type Position = { kind: 'step'; index: number; step: Step } | { kind: 'review' };
type Phase = { kind: 'loading' } | { kind: 'flow' };

// Donate flow (UI overhaul step 3): 3 steps per item (photo of the item, both label photos, details), "Share
// Another Item" for another package of the same food type, then one review page for the sitting. The food type is picked on the Donation tab;
// an item without one gets the picker in a modal. Every item is a local draft saved on each change, so the
// whole flow works offline. Leaving the form starts over next time: there's no "unfinished item" prompt (it confused
// donors in user tests), so drafts left from an earlier visit are discarded on open. Opened from the Donation tab
// (foodTypeId) or a rejected upload reopened from Profile (draftId: straight to the review page, that item only).
export default function NewDonationScreen() {
  const { foodTypeId, draftId } = useLocalSearchParams<{ foodTypeId?: string; draftId?: string }>();
  const theme = useTheme();
  const { foodTypes, categories } = useFoodCatalog();
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [items, setItems] = useState<DonationDraft[]>([]);
  const [position, setPosition] = useState<Position>({ kind: 'review' });
  const [pickTypeFor, setPickTypeFor] = useState<string | null>(null); // draft id whose food type is being picked
  const typePicked = useRef(false); // the picker's onSave ran before its onClose
  const itemPhotoRef = useRef<PhotoStepHandle>(null); // step 1's frame, so the footer's Take Photo can open the camera
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const saveTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  // The label check model loads while the donor is on step 1, so it's warm by the label photos
  useEffect(() => {
    preloadLabelModel();
  }, []);

  // User-test tracking (src/lib/study.ts; no-ops without a session): each step entered (review is step 4), and
  // leaving without sharing (Back, the nav bar) closes the attempt as abandoned
  const lastStep = useRef(0);
  const stepNumber = phase.kind !== 'flow' ? 0 : position.kind === 'review' ? 4 : position.step;
  const itemNumber = position.kind === 'step' ? position.index + 1 : items.length;
  useEffect(() => {
    if (!stepNumber) return;
    lastStep.current = stepNumber;
    track('step_enter', { step: stepNumber, item: itemNumber });
  }, [stepNumber, itemNumber]);
  useEffect(
    () => () => {
      if (!attemptOpen()) return;
      track('donate_abandon', { lastStep: lastStep.current });
      endAttempt();
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const all = await listDrafts();
      if (cancelled) return;
      // Every visit starts over; only a rejected upload reopened from Profile is kept, to fix on the review page
      const reopened = draftId ? all.find((d) => d.id === draftId) : undefined;
      all.filter((d) => d !== reopened).forEach((d) => void discardDraft(d));
      if (reopened) begin([reopened], { kind: 'review' });
      else startFresh();
    })();
    return () => {
      cancelled = true;
    };
    // startFresh/begin only read the route params, which are this effect's dependencies
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId, foodTypeId]);

  function begin(next: DonationDraft[], at: Position, pickFor: string | null = null) {
    setItems(next);
    setPosition(at);
    setPickTypeFor(pickFor);
    setShowErrors(false);
    setPhase({ kind: 'flow' });
  }

  function startFresh() {
    const draft = createDraft(foodTypeId ?? null);
    void putDraft(draft);
    begin([draft], { kind: 'step', index: 0, step: 1 }, draft.foodTypeId ? null : draft.id);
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
    const fields = Object.keys(stepErrors(current, step));
    if (fields.length === 0) return true;
    track('validation_error', { step, fields });
    setShowErrors(true);
    return false;
  }

  function next() {
    if (position.kind !== 'step' || !stepComplete()) return;
    goTo(position.step < 3 ? { ...position, step: (position.step + 1) as Step } : { kind: 'review' });
  }

  // "Share Another Item": another package of the same food type, starting at its photo (designer feedback). A
  // different type is picked through "Donate more" on the Donation Submitted page instead.
  function addAnother() {
    if (position.kind !== 'step' || !stepComplete() || !current) return;
    track('share_another', { items: items.length + 1 });
    const draft = createDraft(current.foodTypeId);
    void putDraft(draft);
    setItems((list) => [...list, draft]);
    goTo({ kind: 'step', index: items.length, step: 1 });
    if (!draft.foodTypeId) setPickTypeFor(draft.id); // shouldn't happen: step 3 is only reached with a type
  }

  // Step 1 of a later item that's still empty: drop it and return to the previous item's details
  function dropEmptyLaterItem(index: number) {
    const item = items[index];
    if (item && isEmptyDraft(item)) {
      setItems((list) => list.filter((d) => d.id !== item.id));
      void discardDraft(item);
    }
    goTo({ kind: 'step', index: index - 1, step: 3 });
  }

  function back() {
    track('back', { fromStep: stepNumber });
    if (phase.kind !== 'flow') {
      leave();
      return;
    }
    if (position.kind === 'review') {
      goTo({ kind: 'step', index: items.length - 1, step: 3 });
      return;
    }
    if (position.step > 1) {
      goTo({ ...position, step: (position.step - 1) as Step });
      return;
    }
    if (position.index === 0) {
      leave(); // the drafts are discarded when the form next opens: it starts over
      return;
    }
    dropEmptyLaterItem(position.index);
  }

  // The food type picker closed without a pick: an empty item has nothing to keep, so step back out of it
  function typePickCancelled(id: string) {
    const index = items.findIndex((d) => d.id === id);
    const item = items[index];
    if (!item || !isEmptyDraft(item)) return; // has photos or details: keep it; the review page asks again
    if (index === 0) {
      void discardDraft(item);
      leave();
    } else {
      dropEmptyLaterItem(index);
    }
  }

  function capturePhoto(kind: PhotoStepKind, ref: string) {
    if (!current) return;
    track('photo_taken', { kind, retake: !!photoOf(current, kind) });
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
    // Timed at the tap, not the upload: the fridge is offline, and upload time measures the network
    track('donate_submit', { items: items.length });
    endAttempt();
    setSubmitting(true);
    saveTimers.current.forEach((timer) => clearTimeout(timer));
    saveTimers.current.clear();
    await enqueueDrafts(items);
    setSubmitting(false);
    // "Donation Submitted"; replace, so Back can't return to a review that's already been sent. Uploads carry on
    // in the background (Profile -> Pending uploads).
    const summary = items.map(({ foodTypeId, itemName, expiresOn }) => ({ foodTypeId, itemName, expiresOn }));
    router.replace({ pathname: '/donation/success', params: { items: JSON.stringify(summary) } });
  }

  // ---------- render ----------
  const copy = step ? STEP_COPY[step] : null;
  const pickingDraft = pickTypeFor ? items.find((d) => d.id === pickTypeFor) : undefined;
  // Step 1: "Take Photo" opens the camera until there's a photo, then "Use This Photo" moves on (designer feedback)
  const needsItemPhoto = step === 1 && !!current && !photoOf(current, 'food');
  const continueTitle = step === 1 ? 'Use This Photo' : 'Continue';

  return (
    <ThemedView style={styles.fill}>
      {/* The nav bar handles the bottom safe area */}
      <SafeAreaView style={styles.form} edges={['top']}>
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={back}
              hitSlop={8}
              style={styles.headerSide}>
              <Feather name="chevron-left" size={24} color={theme.text} />
              <ThemedText style={styles.backLabel}>Back</ThemedText>
            </Pressable>
            <ThemedText style={styles.headerTitle}>Donate Item</ThemedText>
            <View style={styles.headerSide} />
          </View>
          {/* The review is the 4th dash (Donation – Review mockup) */}
          {phase.kind === 'flow' ? (
            <StepProgress count={STEPS.length + 1} current={step ?? STEPS.length + 1} gradients={DONATION_GRADIENTS} />
          ) : null}
        </View>

        {phase.kind === 'loading' ? <ActivityIndicator color={theme.primary} style={styles.loading} /> : null}

        {phase.kind === 'flow' && position.kind === 'review' ? (
          <DonationReview
            items={items}
            foodTypes={foodTypes}
            categories={categories}
            onChange={updateItem}
            onRemove={removeItem}
            onConfirm={confirm}
            submitting={submitting}
          />
        ) : null}

        {phase.kind === 'flow' && current && step && copy ? (
          <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            {/* Keyed per item and step, so each step opens at the top instead of at the last step's scroll offset */}
            <ScrollView
              key={`${current.id}-${step}`}
              contentContainerStyle={[styles.body, step === 1 && styles.bodyFill]}
              keyboardShouldPersistTaps="handled">
              {step !== 2 ? (
                <View style={styles.stepHeading}>
                  <ThemedText style={styles.stepTitle}>{copy.title}</ThemedText>
                  {copy.helper ? <ThemedText style={styles.stepHelper}>{copy.helper}</ThemedText> : null}
                </View>
              ) : null}
              {items.length > 1 ? (
                <ThemedText type="small" themeColor="textSecondary" style={styles.itemCount}>
                  Item {position.kind === 'step' ? position.index + 1 : ''} of {items.length}
                </ThemedText>
              ) : null}

              {step === 1 ? (
                <PhotoStep
                  ref={itemPhotoRef}
                  key={`${current.id}-food`}
                  kind="food"
                  fill
                  photoRef={photoOf(current, 'food')}
                  onCapture={(ref) => capturePhoto('food', ref)}
                  error={errors.foodPhoto}
                />
              ) : step === 2 ? (
                <LabelPhotosStep
                  key={`${current.id}-labels`}
                  photoRefs={{
                    nutrition_label: photoOf(current, 'nutrition_label'),
                    ingredients: photoOf(current, 'ingredients'),
                  }}
                  onCapture={capturePhoto}
                  errors={{ nutrition_label: errors.nutritionPhoto, ingredients: errors.ingredientsPhoto }}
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

            <View style={styles.footer}>
              <View style={styles.footerInner}>
                {step === 3 ? <ShareAnotherButton onPress={addAnother} /> : null}
                {needsItemPhoto ? (
                  // Calls takePhoto inside the tap, so iOS's motion-permission prompt for the guided camera still works
                  <Button title="Take Photo" icon="camera" onPress={() => itemPhotoRef.current?.takePhoto()} />
                ) : (
                  <Button title={continueTitle} onPress={next} />
                )}
              </View>
            </View>
          </KeyboardAvoidingView>
        ) : null}

        {pickingDraft ? (
          <EditStepModal
            target="foodType"
            title="What type of food is this?"
            draft={pickingDraft}
            foodTypes={foodTypes}
            onSave={(next) => {
              typePicked.current = true;
              updateItem(next);
            }}
            onClose={() => {
              if (!typePicked.current) typePickCancelled(pickingDraft.id);
              typePicked.current = false;
              setPickTypeFor(null);
            }}
          />
        ) : null}
      </SafeAreaView>
      {/* Interactive: a tab leaves the form at once, and it starts over next time */}
      <StaticNavBar active="donate" />
    </ThemedView>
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
  loading: {
    marginTop: Spacing.five,
  },
  body: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.four,
  },
  stepHeading: {
    gap: Spacing.two,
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
  itemCount: {
    marginTop: -Spacing.two,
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
});
