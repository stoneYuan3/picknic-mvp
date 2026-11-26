// Read-only pieces of the donation page, shared with My Donations later: photos, nutrition table, allergen tags
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { NUTRIENTS, formatNumber, fromPer100, type NutrientKey } from '@/lib/nutrition';

// Thumbnails; cacheKey = Storage path, so a photo seen once still shows offline on native (expo-image disk cache)
export function PhotoStrip({ paths, urls, size = 120 }: { paths: string[]; urls: Record<string, string>; size?: number }) {
  const theme = useTheme();
  return (
    <View style={styles.photos}>
      {paths.map((path) => (
        <View key={path} style={[styles.photo, { width: size, height: size, backgroundColor: theme.backgroundElement }]}>
          {urls[path] ? (
            <Image
              source={{ uri: urls[path], cacheKey: path }}
              cachePolicy="disk"
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={150}
              accessibilityIgnoresInvertColors
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

export function TagList({ labels, empty }: { labels: string[]; empty: string }) {
  const theme = useTheme();
  if (labels.length === 0) {
    return (
      <ThemedText type="small" themeColor="textSecondary">
        {empty}
      </ThemedText>
    );
  }
  return (
    <View style={styles.tags}>
      {labels.map((label) => (
        <View key={label} style={[styles.tag, { borderColor: theme.line, backgroundColor: theme.surface }]}>
          <ThemedText style={styles.tagText}>{label}</ThemedText>
        </View>
      ))}
    </View>
  );
}

type NutritionTableProps = {
  values: Partial<Record<NutrientKey, number | null>>; // per 100 g / 100 mL, OFF units
  servingQuantity: number | null;
  servingUnit: 'g' | 'ml' | null;
  servingSize: string | null;
};

// Canadian Nutrition Facts order; per serving when the serving is known, else per 100 g / 100 mL.
// A missing value shows "–", never 0.
export function NutritionTable({ values, servingQuantity, servingUnit, servingSize }: NutritionTableProps) {
  const theme = useTheme();
  const perServing = !!servingQuantity && !!servingUnit;
  const basis = perServing
    ? (servingSize ?? `${formatNumber(servingQuantity, 1)} ${servingUnit === 'ml' ? 'mL' : 'g'}`)
    : servingUnit === 'ml'
      ? '100 mL'
      : '100 g';

  return (
    <View style={[styles.table, { borderColor: theme.line }]}>
      <ThemedText type="smallBold">Per {basis}</ThemedText>
      {NUTRIENTS.map((def) => {
        const stored = values[def.key];
        const shown =
          stored === null || stored === undefined
            ? '–'
            : `${formatNumber(fromPer100(stored, def.unit, perServing ? servingQuantity : null), def.decimals)} ${def.unit}`;
        return (
          <View key={def.key} style={[styles.tableRow, { borderTopColor: theme.line }]}>
            <ThemedText style={styles.tableLabel}>{def.label}</ThemedText>
            <ThemedText style={styles.tableValue}>{shown}</ThemedText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  photos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  photo: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  tag: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + 2,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  tagText: {
    fontFamily: BrandFonts.medium,
    fontSize: 15,
    lineHeight: 20,
  },
  table: {
    borderWidth: 1,
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.three,
    paddingTop: Spacing.one,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tableLabel: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
  },
  tableValue: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 15,
    lineHeight: 20,
  },
});
