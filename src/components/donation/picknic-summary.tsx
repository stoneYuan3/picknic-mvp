import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';

import { FormField } from '@/components/donate/form-field';
import { Notice } from '@/components/donate/notice';
import { NutritionTable, TagList } from '@/components/donation/donation-details';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import type { Allergen } from '@/hooks/use-food-catalog';
import { useOffSummary } from '@/hooks/use-off-summary';
import { useTheme } from '@/hooks/use-theme';

const DISCLAIMER =
  'This summary is crowd-sourced from Open Food Facts and may be incomplete or not match this package. ' +
  'You are responsible for checking the package, nutrition label and ingredient photos yourself, especially for allergies.';

// "Picknic Summary": nutrition and allergens for the donation's barcode, fetched live from Open Food Facts
export function PicknicSummary({ barcode, allergens }: { barcode: string; allergens: Allergen[] }) {
  const theme = useTheme();
  const { result, loading, reload } = useOffSummary(barcode);
  const label = (code: string) => allergens.find((a) => a.code === code)?.label ?? code;

  return (
    <FormField label="Picknic Summary">
      <Notice text={DISCLAIMER} />

      {loading ? <ActivityIndicator color={theme.primary} style={styles.loading} /> : null}

      {!loading && result?.status === 'not_found' ? (
        <ThemedText themeColor="textSecondary">
          This product isn’t in Open Food Facts yet. Check the photos above for its nutrition and allergens.
        </ThemedText>
      ) : null}

      {!loading && (result?.status === 'offline' || result?.status === 'rate_limited') ? (
        <View style={styles.retry}>
          <ThemedText themeColor="textSecondary">
            {result.status === 'offline'
              ? 'Connect to the internet to load the summary.'
              : 'Open Food Facts is busy. Try again in a minute.'}
          </ThemedText>
          <Button title="Try again" variant="secondary" onPress={reload} />
        </View>
      ) : null}

      {!loading && result?.status === 'found' ? (
        <View style={styles.body}>
          {result.product.name || result.product.brands ? (
            <ThemedText type="smallBold">
              {[result.product.name, result.product.brands].filter(Boolean).join(' · ')}
            </ThemedText>
          ) : null}

          <View style={styles.group}>
            <ThemedText type="smallBold">Contains</ThemedText>
            <TagList
              labels={result.product.contains.map(label)}
              empty="No allergen info on Open Food Facts – check the package."
            />
          </View>
          {result.product.may_contain.length > 0 ? (
            <View style={styles.group}>
              <ThemedText type="smallBold">May contain</ThemedText>
              <TagList labels={result.product.may_contain.map(label)} empty="" />
            </View>
          ) : null}

          {Object.keys(result.product.nutrients).length > 0 ? (
            <NutritionTable
              values={result.product.nutrients}
              servingQuantity={result.product.serving_quantity}
              servingUnit={result.product.serving_unit}
              servingSize={result.product.serving_size}
            />
          ) : (
            <ThemedText themeColor="textSecondary">No nutrition facts on Open Food Facts.</ThemedText>
          )}

          <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(result.product.url)} hitSlop={6}>
            <ThemedText type="small" themeColor="textSecondary">
              Data from Open Food Facts (ODbL) · <ThemedText type="small" themeColor="primaryText">View product</ThemedText>
            </ThemedText>
          </Pressable>
        </View>
      ) : null}
    </FormField>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignSelf: 'flex-start',
  },
  retry: {
    gap: Spacing.two,
    alignItems: 'flex-start',
  },
  body: {
    gap: Spacing.three,
  },
  group: {
    gap: Spacing.two,
  },
});
