import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FoodTypePicker } from '@/components/donate/food-type-picker';
import { LabelPhotosStep } from '@/components/donate/label-photos-step';
import { PhotoStep } from '@/components/donate/photo-step';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { FoodType } from '@/hooks/use-food-catalog';
import {
  photoOf,
  STEP_COPY,
  STEP_PHOTO_KINDS,
  withPhoto,
  type PhotoStepKind,
} from '@/lib/donations/steps';
import type { DonationDraft } from '@/lib/donations/types';
import { deletePhoto } from '@/lib/local-db';

export type EditTarget = 'foodType' | 1 | 2; // step 3 (details) is edited in place on the review page

type EditStepModalProps = {
  target: EditTarget;
  draft: DonationDraft;
  foodTypes: FoodType[];
  onSave: (next: DonationDraft) => void;
  onClose: () => void;
  title?: string; // food type mode: e.g. "What type of food is this?" when the item has none yet
};

type Photos = Partial<Record<PhotoStepKind, string | null>>;

// Re-open part of an item in a modal: its food type (also used when an item has none yet), the item photo, or
// both label photos. Mounted only while open, so it starts from the saved item.
export function EditStepModal({ target, draft, foodTypes, onSave, onClose, title }: EditStepModalProps) {
  const kinds = target === 'foodType' ? [] : STEP_PHOTO_KINDS[target];
  const original: Photos = Object.fromEntries(kinds.map((kind) => [kind, photoOf(draft, kind)]));
  const [photos, setPhotos] = useState<Photos>(original);

  const changed = kinds.filter((kind) => photos[kind] && photos[kind] !== original[kind]);

  // Photos taken here but not saved are thrown away
  function cancel() {
    changed.forEach((kind) => void deletePhoto(photos[kind]!));
    onClose();
  }

  function save() {
    let next = draft;
    for (const kind of changed) {
      const result = withPhoto(next, kind, photos[kind]!);
      result.removed.forEach((ref) => void deletePhoto(ref));
      next = result.draft;
    }
    if (changed.length) onSave(next);
    onClose();
  }

  // Retaking again before saving: the in-between photo isn't needed
  function capture(kind: PhotoStepKind, ref: string) {
    const previous = photos[kind];
    if (previous && previous !== original[kind]) void deletePhoto(previous);
    setPhotos((current) => ({ ...current, [kind]: ref }));
  }

  const heading = target === 'foodType' ? (title ?? 'Food type') : STEP_COPY[target === 1 ? 1 : 2].title;
  const helper = target === 1 ? STEP_COPY[1].helper : undefined;

  return (
    <Modal visible animationType="slide" onRequestClose={cancel}>
      <ThemedView style={styles.fill}>
        <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
          {target !== 2 ? (
            <View style={styles.header}>
              <ThemedText type="subtitle">{heading}</ThemedText>
              {helper ? <ThemedText themeColor="textSecondary">{helper}</ThemedText> : null}
            </View>
          ) : null}

          {target === 'foodType' ? (
            <View style={[styles.body, styles.fill]}>
              <FoodTypePicker
                foodTypes={foodTypes}
                selectedId={draft.foodTypeId}
                onSelect={(foodType) => {
                  onSave({
                    ...draft,
                    foodTypeId: foodType.id,
                    serverError: draft.serverError?.field === 'foodType' ? null : draft.serverError,
                  });
                  onClose();
                }}
              />
            </View>
          ) : (
            <ScrollView contentContainerStyle={[styles.body, styles.sections]}>
              {target === 1 ? (
                <PhotoStep kind="food" photoRef={photos.food ?? null} onCapture={(ref) => capture('food', ref)} />
              ) : (
                <LabelPhotosStep photoRefs={photos} onCapture={capture} />
              )}
            </ScrollView>
          )}

          <View style={styles.footer}>
            <View style={styles.footerRow}>
              <View style={styles.footerButton}>
                <Button title="Cancel" variant="secondary" onPress={cancel} />
              </View>
              {target !== 'foodType' ? (
                <View style={styles.footerButton}>
                  <Button title="Save" disabled={changed.length === 0} onPress={save} />
                </View>
              ) : null}
            </View>
          </View>
        </SafeAreaView>
      </ThemedView>
    </Modal>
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
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
  },
  body: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
  },
  sections: {
    gap: Spacing.four,
    paddingTop: Spacing.three,
  },
  footer: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
  },
  footerRow: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: Spacing.two,
  },
  footerButton: {
    flex: 1,
  },
});
