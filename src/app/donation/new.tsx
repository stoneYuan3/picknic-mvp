import { Feather } from '@react-native-vector-icons/feather';
import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DonationForm } from '@/components/donate/donation-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useFoodCatalog } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { emptyNutrition, type DonationDraft } from '@/lib/donations/types';
import { enqueueDraft } from '@/lib/donations/upload-queue';
import { deleteDraft, deletePhoto, getDraft, listDrafts, putDraft } from '@/lib/local-db';

function createDraft(foodTypeId: string | null): DonationDraft {
  return {
    id: randomUUID(), // also the donation id, so a retried upload can't create a duplicate
    itemName: '',
    foodTypeId,
    expiresOn: null,
    allergenCodes: [],
    photos: [],
    nutrition: emptyNutrition(),
    serverError: null,
    updatedAt: Date.now(),
  };
}

type Phase = { kind: 'loading' } | { kind: 'prompt'; existing: DonationDraft } | { kind: 'editing' };

// Donate form. Opened from a Donate row (food type pre-filled), Fridge feed (empty), or a rejected upload (draftId).
export default function NewDonationScreen() {
  const { foodTypeId, draftId } = useLocalSearchParams<{ foodTypeId?: string; draftId?: string }>();
  const theme = useTheme();
  const { categories, foodTypes, allergens } = useFoodCatalog();
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [draft, setDraft] = useState<DonationDraft | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const reopened = draftId ? await getDraft(draftId) : undefined;
      if (reopened) {
        if (!cancelled) start(reopened);
        return;
      }
      // One open draft at a time: offer to continue it or start over (spec §8.1)
      const [existing] = await listDrafts();
      if (cancelled) return;
      if (existing) setPhase({ kind: 'prompt', existing });
      else start(createDraft(foodTypeId ?? null));
    })();
    return () => {
      cancelled = true;
    };
  }, [draftId, foodTypeId]);

  function start(next: DonationDraft) {
    setDraft(next);
    setPhase({ kind: 'editing' });
    void putDraft(next);
  }

  async function startOver() {
    for (const old of await listDrafts()) {
      await Promise.all(old.photos.map((p) => deletePhoto(p.ref)));
      await deleteDraft(old.id);
    }
    start(createDraft(foodTypeId ?? null));
  }

  // Save the draft on every change (debounced), photos included, so nothing is lost offline
  function handleChange(next: DonationDraft) {
    const stamped = { ...next, updatedAt: Date.now() };
    setDraft(stamped);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void putDraft(stamped), 300);
  }

  async function handleSubmit() {
    if (!draft) return;
    setSubmitting(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    await enqueueDraft(draft);
    setSubmitting(false);
    router.dismissTo('/profile'); // shows it under "Pending upload" until the upload succeeds
  }

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <ThemedText type="subtitle">Donate food</ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close (your draft is saved)"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/donate'))}
            style={styles.close}>
            <Feather name="x" size={24} color={theme.text} />
          </Pressable>
        </View>

        {phase.kind === 'loading' ? <ActivityIndicator color={theme.primary} style={styles.loading} /> : null}

        {phase.kind === 'prompt' ? (
          <View style={styles.prompt}>
            <ThemedText type="title">You have an unfinished draft</ThemedText>
            <ThemedText themeColor="textSecondary">
              {phase.existing.itemName.trim() || 'Untitled donation'} · last edited{' '}
              {new Date(phase.existing.updatedAt).toLocaleString()}
            </ThemedText>
            <Button title="Continue your draft" onPress={() => start(phase.existing)} />
            <Button title="Start over" variant="secondary" onPress={startOver} />
          </View>
        ) : null}

        {phase.kind === 'editing' && draft ? (
          <DonationForm
            draft={draft}
            onChange={handleChange}
            categories={categories}
            foodTypes={foodTypes}
            allergens={allergens}
            onSubmit={handleSubmit}
            submitting={submitting}
          />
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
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
});
