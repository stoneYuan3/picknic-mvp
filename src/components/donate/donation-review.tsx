import { Feather } from '@react-native-vector-icons/feather';
import { Image } from 'expo-image';
import { useRef, useState, type ComponentRef } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { EditStepModal } from '@/components/donate/edit-step-modal';
import { ItemDetailsFields } from '@/components/donate/item-details-step';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { FoodType } from '@/hooks/use-food-catalog';
import { useStoredPhoto } from '@/hooks/use-stored-photo';
import { useTheme } from '@/hooks/use-theme';
import { photoOf, type PhotoStepKind, type Step } from '@/lib/donations/steps';
import type { DonationDraft } from '@/lib/donations/types';
import { firstIncompleteStep, validateDraft, type FieldErrors } from '@/lib/donations/validate';
import { foodPhotoUrl } from '@/lib/food-photos';

type DonationReviewProps = {
  items: DonationDraft[];
  foodTypes: FoodType[];
  onChange: (next: DonationDraft) => void;
  onRemove: (id: string) => void;
  onBack: () => void;
  onConfirm: () => void;
  submitting: boolean;
};

const GALLERY: { kind: PhotoStepKind; step: Step; label: string }[] = [
  { kind: 'food', step: 2, label: 'Item' },
  { kind: 'nutrition_label', step: 3, label: 'Nutrition' },
  { kind: 'ingredients', step: 4, label: 'Ingredients' },
];

// Confirmation page: every item of this sitting. Steps 1–4 reopen in a modal; title and date edit in place.
export function DonationReview({ items, foodTypes, onChange, onRemove, onBack, onConfirm, submitting }: DonationReviewProps) {
  const theme = useTheme();
  const [showErrors, setShowErrors] = useState(false);
  const [editing, setEditing] = useState<{ id: string; step: Step } | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const positions = useRef<Record<string, number>>({});

  const editingDraft = editing ? items.find((item) => item.id === editing.id) : undefined;

  function confirm() {
    const incomplete = items.find((item) => firstIncompleteStep(item) !== null);
    if (incomplete) {
      setShowErrors(true);
      const y = positions.current[incomplete.id] ?? 0;
      scrollRef.current?.scrollTo({ y: Math.max(0, y - Spacing.three), animated: true });
      return;
    }
    onConfirm();
  }

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.column}>
          <View style={styles.heading}>
            <ThemedText type="subtitle">Review your donation</ThemedText>
            <ThemedText themeColor="textSecondary">
              Check each item, then confirm. Tap a photo or the food type to change it.
            </ThemedText>
          </View>

          {items.map((item, index) => (
            <View
              key={item.id}
              onLayout={(e) => {
                positions.current[item.id] = e.nativeEvent.layout.y;
              }}>
              <ItemCard
                draft={item}
                number={index + 1}
                foodType={foodTypes.find((t) => t.id === item.foodTypeId)}
                errors={showErrors ? validateDraft(item) : {}}
                canRemove={items.length > 1}
                onEdit={(step) => setEditing({ id: item.id, step })}
                onChange={(patch) => onChange({ ...item, ...patch })}
                onRemove={() => confirmRemove(item, () => onRemove(item.id))}
              />
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: theme.surface, borderTopColor: theme.line }]}>
        <View style={styles.footerRow}>
          <View style={styles.footerButton}>
            <Button title="Back" variant="secondary" disabled={submitting} onPress={onBack} />
          </View>
          <View style={styles.footerButton}>
            <Button title={items.length > 1 ? `Confirm ${items.length} items` : 'Confirm'} loading={submitting} onPress={confirm} />
          </View>
        </View>
      </View>

      {editing && editingDraft ? (
        <EditStepModal
          step={editing.step}
          draft={editingDraft}
          foodTypes={foodTypes}
          onSave={onChange}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

// Alert buttons don't work in react-native-web, so the web asks with the browser's confirm dialog
function confirmRemove(item: DonationDraft, remove: () => void) {
  const name = item.itemName.trim() || 'this item';
  const message = `Remove ${name} from this donation? Its photos will be deleted.`;
  if (Platform.OS === 'web') {
    if (window.confirm(message)) remove();
    return;
  }
  Alert.alert('Remove item?', message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: remove },
  ]);
}

type ItemCardProps = {
  draft: DonationDraft;
  number: number;
  foodType: FoodType | undefined;
  errors: FieldErrors;
  canRemove: boolean;
  onEdit: (step: Step) => void;
  onChange: (patch: Partial<DonationDraft>) => void;
  onRemove: () => void;
};

function ItemCard({ draft, number, foodType, errors, canRemove, onEdit, onChange, onRemove }: ItemCardProps) {
  const theme = useTheme();
  const typeUri = foodPhotoUrl(foodType?.photo_path ?? null);
  const photoErrors = [errors.foodPhoto, errors.nutritionPhoto, errors.ingredientsPhoto].filter(Boolean);

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      <View style={styles.cardHeader}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          Item {number}
        </ThemedText>
        {canRemove ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove item ${number}`} onPress={onRemove} hitSlop={8}>
            <ThemedText type="smallBold" themeColor="danger">
              Remove
            </ThemedText>
          </Pressable>
        ) : null}
      </View>

      {draft.serverError && draft.serverError.field === null ? (
        <View style={[styles.banner, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="small" themeColor="danger">
            {draft.serverError.message}
          </ThemedText>
        </View>
      ) : null}

      <View style={styles.gallery}>
        {GALLERY.map(({ kind, step, label }) => (
          <GalleryPhoto
            key={kind}
            photoRef={photoOf(draft, kind)}
            label={label}
            missing={!!errors[kind === 'food' ? 'foodPhoto' : kind === 'nutrition_label' ? 'nutritionPhoto' : 'ingredientsPhoto']}
            onPress={() => onEdit(step)}
          />
        ))}
      </View>
      {photoErrors.length ? (
        <ThemedText type="small" themeColor="danger">
          {photoErrors.join(' ')}
        </ThemedText>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={foodType ? `Food type: ${foodType.name}. Change` : 'Choose a food type'}
        onPress={() => onEdit(1)}
        style={({ pressed }) => [
          styles.typeRow,
          { backgroundColor: theme.backgroundElement, borderColor: errors.foodType ? theme.danger : 'transparent' },
          pressed && styles.pressed,
        ]}>
        <View style={[styles.typeThumb, { backgroundColor: theme.backgroundSelected }]}>
          {typeUri ? <Image source={{ uri: typeUri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        </View>
        <View style={styles.typeText}>
          <ThemedText type="small" themeColor="textSecondary">
            Food type
          </ThemedText>
          <ThemedText type="smallBold">{foodType?.name ?? 'Choose a food type'}</ThemedText>
        </View>
        <Feather name="chevron-right" size={20} color={theme.textSecondary} />
      </Pressable>
      {errors.foodType ? (
        <ThemedText type="small" themeColor="danger">
          {errors.foodType}
        </ThemedText>
      ) : null}

      <ItemDetailsFields draft={draft} errors={errors} onChange={onChange} />
    </View>
  );
}

function GalleryPhoto({ photoRef, label, missing, onPress }: { photoRef: string | null; label: string; missing: boolean; onPress: () => void }) {
  const theme = useTheme();
  const uri = useStoredPhoto(photoRef);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={photoRef ? `${label} photo. Retake` : `Add ${label.toLowerCase()} photo`}
      onPress={onPress}
      style={({ pressed }) => [styles.galleryItem, pressed && styles.pressed]}>
      <View
        style={[
          styles.galleryPhoto,
          { backgroundColor: theme.backgroundElement, borderColor: missing ? theme.danger : 'transparent' },
        ]}>
        {uri ? (
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <Feather name="camera" size={22} color={missing ? theme.danger : theme.textSecondary} />
        )}
      </View>
      <ThemedText type="small" themeColor="textSecondary" style={styles.galleryLabel}>
        {label}
      </ThemedText>
    </Pressable>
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
    gap: Spacing.three,
  },
  heading: {
    gap: Spacing.one,
    paddingTop: Spacing.two,
  },
  card: {
    gap: Spacing.three,
    padding: Spacing.three,
    borderWidth: 1,
    borderRadius: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  banner: {
    padding: Spacing.three,
    borderRadius: 10,
  },
  gallery: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  galleryItem: {
    flex: 1,
    gap: Spacing.one,
  },
  galleryPhoto: {
    aspectRatio: 3 / 4,
    borderRadius: 8,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryLabel: {
    textAlign: 'center',
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.two + Spacing.one,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  typeThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
    overflow: 'hidden',
  },
  typeText: {
    flex: 1,
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
  footer: {
    borderTopWidth: 1,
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
