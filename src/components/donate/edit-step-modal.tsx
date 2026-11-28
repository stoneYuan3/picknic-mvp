import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FoodTypePicker } from '@/components/donate/food-type-picker';
import { PhotoStep } from '@/components/donate/photo-step';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { FoodType } from '@/hooks/use-food-catalog';
import { PHOTO_STEP_KIND, photoOf, STEP_COPY, withPhoto, type Step } from '@/lib/donations/steps';
import type { DonationDraft } from '@/lib/donations/types';
import { deletePhoto } from '@/lib/local-db';

type EditStepModalProps = {
  step: Step; // 1–4; step 5 is edited in place on the review page
  draft: DonationDraft;
  foodTypes: FoodType[];
  onSave: (next: DonationDraft) => void;
  onClose: () => void;
};

// Review page: re-open one of steps 1–4 for an item. Mounted only while open, so it starts from the saved item.
export function EditStepModal({ step, draft, foodTypes, onSave, onClose }: EditStepModalProps) {
  const kind = PHOTO_STEP_KIND[step];
  const original = kind ? photoOf(draft, kind) : null;
  const [photoRef, setPhotoRef] = useState<string | null>(original);
  const copy = STEP_COPY[step];

  // A photo taken here but not saved is thrown away
  function cancel() {
    if (photoRef && photoRef !== original) void deletePhoto(photoRef);
    onClose();
  }

  function savePhoto() {
    if (kind && photoRef && photoRef !== original) {
      const { draft: next, removed } = withPhoto(draft, kind, photoRef);
      removed.forEach((ref) => void deletePhoto(ref));
      onSave(next);
    }
    onClose();
  }

  // Retaking again before saving: the in-between photo isn't needed
  function capture(ref: string) {
    if (photoRef && photoRef !== original) void deletePhoto(photoRef);
    setPhotoRef(ref);
  }

  return (
    <Modal visible animationType="slide" onRequestClose={cancel}>
      <ThemedView style={styles.fill}>
        <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
          <View style={styles.header}>
            <ThemedText type="subtitle">{copy.title}</ThemedText>
            {copy.helper ? <ThemedText themeColor="textSecondary">{copy.helper}</ThemedText> : null}
          </View>

          {kind ? (
            <ScrollView contentContainerStyle={styles.body}>
              <PhotoStep kind={kind} photoRef={photoRef} onCapture={capture} />
            </ScrollView>
          ) : (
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
          )}

          <View style={styles.footer}>
            <View style={styles.footerRow}>
              <View style={styles.footerButton}>
                <Button title="Cancel" variant="secondary" onPress={cancel} />
              </View>
              {kind ? (
                <View style={styles.footerButton}>
                  <Button title="Save" disabled={!photoRef} onPress={savePhoto} />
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
