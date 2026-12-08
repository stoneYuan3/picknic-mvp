import { Feather } from '@react-native-vector-icons/feather';
import { useRef, useState, type ComponentRef } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { DateEditModal } from '@/components/donate/date-edit-modal';
import { DonationCard } from '@/components/donate/donation-card';
import { EditStepModal, type EditTarget } from '@/components/donate/edit-step-modal';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { BrandFonts, MaxContentWidth, Spacing } from '@/constants/theme';
import type { FoodCategory, FoodType } from '@/hooks/use-food-catalog';
import { useStoredPhoto } from '@/hooks/use-stored-photo';
import { useTheme } from '@/hooks/use-theme';
import { photoOf } from '@/lib/donations/steps';
import type { DonationDraft } from '@/lib/donations/types';
import { firstIncompleteStep, validateDraft, type FieldErrors } from '@/lib/donations/validate';
import { track } from '@/lib/study';

type DonationReviewProps = {
  items: DonationDraft[];
  foodTypes: FoodType[];
  categories: FoodCategory[];
  onChange: (next: DonationDraft) => void;
  onRemove: (id: string) => void;
  onConfirm: () => void;
  submitting: boolean;
};

type Editing = { id: string; target: EditTarget | 'date' };

// Review page (Donation – Review (Step 3).png): one card per item of this sitting. Category and Best before are
// edited in popups; the photos (no gallery) and the title aren't shown, and Package isn't editable here (Back
// changes them). Each card has its own safety confirmation; "Share donation" needs every item confirmed
// and complete. Confirmations aren't saved with the drafts, so reopening the review asks again.
export function DonationReview({ items, foodTypes, categories, onChange, onRemove, onConfirm, submitting }: DonationReviewProps) {
  const [showErrors, setShowErrors] = useState(false);
  const [confirmedIds, setConfirmedIds] = useState<ReadonlySet<string>>(new Set());
  const [editing, setEditing] = useState<Editing | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const positions = useRef<Record<string, number>>({});

  const editingDraft = editing ? items.find((item) => item.id === editing.id) : undefined;
  const allConfirmed = items.every((item) => confirmedIds.has(item.id));

  function toggleConfirmed(id: string) {
    setConfirmedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function share() {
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
    <View style={styles.fill}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <View style={styles.heading}>
            <ThemedText style={styles.title}>Review your donation</ThemedText>
            <ThemedText style={styles.subtitle}>One last look before it goes to the fridge.</ThemedText>
          </View>

          {items.map((item, index) => (
            <View
              key={item.id}
              onLayout={(e) => {
                positions.current[item.id] = e.nativeEvent.layout.y;
              }}>
              <ReviewCard
                draft={item}
                number={index + 1}
                count={items.length}
                foodTypes={foodTypes}
                categories={categories}
                errors={showErrors ? validateDraft(item) : {}}
                onEdit={(target) => {
                  track('review_edit', { target }); // user-test tracking (src/lib/study.ts)
                  setEditing({ id: item.id, target });
                }}
                onRemove={() => confirmRemove(item, () => onRemove(item.id))}
                confirmed={confirmedIds.has(item.id)}
                onToggleConfirmed={() => toggleConfirmed(item.id)}
              />
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.footerInner}>
          <Button
            title={items.length > 1 ? `Share ${items.length} donations` : 'Share donation'}
            loading={submitting}
            disabled={!allConfirmed}
            onPress={share}
          />
        </View>
      </View>

      {editing && editingDraft && editing.target === 'date' ? (
        <DateEditModal
          value={editingDraft.expiresOn}
          onSave={(expiresOn) => onChange({ ...editingDraft, expiresOn })}
          onClose={() => setEditing(null)}
        />
      ) : editing && editingDraft && editing.target !== 'date' ? (
        <EditStepModal
          target={editing.target}
          draft={editingDraft}
          foodTypes={foodTypes}
          onSave={onChange}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </View>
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

type ReviewCardProps = {
  draft: DonationDraft;
  number: number;
  count: number;
  foodTypes: FoodType[];
  categories: FoodCategory[];
  errors: FieldErrors;
  onEdit: (target: EditTarget | 'date') => void;
  onRemove: () => void;
  confirmed: boolean;
  onToggleConfirmed: () => void;
};

function ReviewCard({
  draft,
  number,
  count,
  foodTypes,
  categories,
  errors,
  onEdit,
  onRemove,
  confirmed,
  onToggleConfirmed,
}: ReviewCardProps) {
  const theme = useTheme();
  const foodType = foodTypes.find((t) => t.id === draft.foodTypeId);
  const category = categories.find((c) => c.id === foodType?.category_id);
  const itemPhoto = useStoredPhoto(photoOf(draft, 'food'));
  const photoErrors = [errors.foodPhoto, errors.nutritionPhoto, errors.ingredientsPhoto].filter(Boolean);
  const rejected = draft.serverError && draft.serverError.field === null ? draft.serverError.message : null;

  return (
    <DonationCard
      foodTypeName={foodType?.name}
      category={category?.name}
      expiresOn={draft.expiresOn}
      sealed={draft.sealed}
      thumbUri={itemPhoto}
      bottom={
        <>
          {/* The title and photos aren't shown on the card, so their problems are listed here */}
          {errors.itemName ? (
            <ThemedText type="small" themeColor="danger">
              {errors.itemName} Go Back to Item Details to change it.
            </ThemedText>
          ) : null}
          {photoErrors.length ? (
            <ThemedText type="small" themeColor="danger">
              {photoErrors.join(' ')} Go Back to add it.
            </ThemedText>
          ) : null}
          <SafetyCheck checked={confirmed} onToggle={onToggleConfirmed} />
        </>
      }
      onEditCategory={() => onEdit('foodType')}
      onEditDate={() => onEdit('date')}
      errors={{
        category: errors.foodType,
        date: errors.expiresOn,
        package: errors.sealed ? 'Go Back to Item Details to confirm the item is sealed.' : undefined,
      }}
      top={
        count > 1 || rejected ? (
          <View style={styles.cardTop}>
            {count > 1 ? (
              <View style={styles.cardTopRow}>
                <ThemedText type="smallBold" themeColor="textSecondary">
                  Item {number}
                </ThemedText>
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove item ${number}`} onPress={onRemove} hitSlop={8}>
                  <ThemedText type="smallBold" themeColor="danger">
                    Remove
                  </ThemedText>
                </Pressable>
              </View>
            ) : null}
            {rejected ? (
              <View style={[styles.banner, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="small" themeColor="danger">
                  {rejected}
                </ThemedText>
              </View>
            ) : null}
          </View>
        ) : undefined
      }
    />
  );
}

// "I confirm this food is safe to eat…": one per card, every item must be ticked before sharing
function SafetyCheck({ checked, onToggle }: { checked: boolean; onToggle: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onToggle}
      style={styles.confirmRow}>
      <View style={[styles.checkbox, { borderColor: theme.primary, backgroundColor: checked ? theme.primary : theme.surface }]}>
        {checked ? <Feather name="check" size={18} color={theme.onPrimary} /> : null}
      </View>
      <ThemedText style={styles.confirmText} themeColor="textSecondary">
        I confirm this food is safe to eat and within its best-before date.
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
    gap: Spacing.four,
  },
  heading: {
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  title: {
    fontFamily: BrandFonts.bold,
    fontSize: 26,
    lineHeight: 34,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
  },
  cardTop: {
    gap: Spacing.two,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  banner: {
    padding: Spacing.three,
    borderRadius: 10,
  },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
  },
  // 24px above the nav bar's teal top (Figma), like the form's other steps; no background, so the active tab's
  // icon shows through the padding
  footer: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two + Spacing.one,
    paddingBottom: Spacing.four,
  },
  footerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
});
