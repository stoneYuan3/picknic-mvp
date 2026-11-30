import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type DonationCardProps = {
  foodTypeName: string | undefined;
  category: string | undefined;
  itemName: string;
  expiresOn: string | null; // YYYY-MM-DD
  sealed: boolean | undefined;
  thumbUri: string | null; // review: the donor's item photo; success: the food type icon
  top?: ReactNode; // above the header, e.g. "Item 2 · Remove"
  gallery?: ReactNode; // review only: the donor's photos, tap to retake
  bottom?: ReactNode; // review only: last inside the card, e.g. the safety confirmation
  onEditCategory?: () => void; // absent = read-only (success page)
  onEditDate?: () => void;
  errors?: Partial<Record<'category' | 'title' | 'date' | 'package', string>>;
};

// One donated item (Donation – Review / Success mockups): "Your donation" + food type, then Category, Title,
// Best before and Package rows. Edit links appear only where the review passes a handler. The mockup's header
// gradient is left for later; it's a flat light teal for now.
export function DonationCard({
  foodTypeName,
  category,
  itemName,
  expiresOn,
  sealed,
  thumbUri,
  top,
  gallery,
  bottom,
  onEditCategory,
  onEditDate,
  errors = {},
}: DonationCardProps) {
  const theme = useTheme();

  return (
    <View style={[styles.card, { borderColor: theme.primary, backgroundColor: theme.surface }]}>
      {top}
      <View style={[styles.header, { backgroundColor: theme.inputFill }]}>
        <View style={[styles.thumb, { backgroundColor: theme.backgroundElement }]}>
          {thumbUri ? <Image source={{ uri: thumbUri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        </View>
        <View style={styles.headerText}>
          <ThemedText type="small">Your donation</ThemedText>
          <ThemedText style={styles.headerName} numberOfLines={2}>
            {foodTypeName ?? 'Choose a food type'}
          </ThemedText>
        </View>
      </View>

      {gallery}

      <View>
        <Row label="Category" value={category ?? '—'} onEdit={onEditCategory} error={errors.category} />
        <Row label="Title" value={itemName.trim() || '—'} error={errors.title} />
        <Row label="Best before" value={expiresOn ?? '—'} onEdit={onEditDate} error={errors.date} />
        <Row
          label="Package"
          value={sealed ? 'Sealed and undamaged' : 'Not confirmed'}
          valueDanger={!sealed}
          error={errors.package}
          last
        />
      </View>
      {bottom}
    </View>
  );
}

function Row({
  label,
  value,
  onEdit,
  error,
  valueDanger,
  last,
}: {
  label: string;
  value: string;
  onEdit?: () => void;
  error?: string;
  valueDanger?: boolean;
  last?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.rowWrap, !last && { borderBottomWidth: 1, borderBottomColor: theme.inputFill }]}>
      <View style={styles.row}>
        <ThemedText style={[styles.label, { color: theme.primaryText }]}>{label}</ThemedText>
        <View style={styles.valueSide}>
          <ThemedText style={styles.value} themeColor={valueDanger ? 'danger' : 'text'}>
            {value}
          </ThemedText>
          {onEdit ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${label.toLowerCase()}`} onPress={onEdit} hitSlop={8}>
              <ThemedText style={[styles.edit, { color: theme.primaryText }]}>Edit</ThemedText>
            </Pressable>
          ) : null}
        </View>
      </View>
      {error ? (
        <ThemedText type="small" themeColor="danger">
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 2,
    borderRadius: 16,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  header: {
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
  headerText: {
    flex: 1,
  },
  headerName: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 20,
    lineHeight: 26,
  },
  rowWrap: {
    paddingVertical: Spacing.three,
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  label: {
    fontFamily: BrandFonts.medium,
    fontSize: 16,
    lineHeight: 22,
  },
  valueSide: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  value: {
    flexShrink: 1,
    fontFamily: BrandFonts.semiBold,
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'right',
  },
  edit: {
    fontFamily: BrandFonts.medium,
    fontSize: 16,
    lineHeight: 22,
    textDecorationLine: 'underline',
  },
});
