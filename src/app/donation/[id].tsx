import { Feather } from '@react-native-vector-icons/feather';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FormField } from '@/components/donate/form-field';
import { Notice } from '@/components/donate/notice';
import { NutritionTable, PhotoStrip, TagList } from '@/components/donation/donation-details';
import { PickNicSummary } from '@/components/donation/picknic-summary';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useDonation } from '@/hooks/use-donation';
import { useFoodCatalog } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { isUnlisted, type DonationDetail } from '@/lib/donations/feed';
import type { PhotoKind } from '@/lib/donations/types';

// YYYY-MM-DD read as a calendar date (noon avoids a timezone shift to the previous day)
function formatDay(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

// One donation, read-only, in the v3 form's order with the PickNic Summary after the ingredient photo
export default function DonationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { donation, photoUrls, status, partial, reload } = useDonation(id);

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <ThemedText type="subtitle">Donation</ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/feed'))}
            style={styles.close}>
            <Feather name="x" size={24} color={theme.text} />
          </Pressable>
        </View>

        {status === 'loading' && !donation ? <ActivityIndicator color={theme.primary} style={styles.loading} /> : null}

        {status === 'not_found' ? (
          <Message text="This donation isn’t available." />
        ) : status === 'error' && !donation ? (
          <Message text="Couldn’t load this donation. Check your connection and try again." onRetry={reload} />
        ) : donation ? (
          <Details donation={donation} photoUrls={photoUrls} partial={partial} />
        ) : null}
      </SafeAreaView>
    </ThemedView>
  );
}

function Details({ donation, photoUrls, partial }: { donation: DonationDetail; photoUrls: Record<string, string>; partial: boolean }) {
  const { allergens } = useFoodCatalog();
  const pathsOf = (kind: PhotoKind) => donation.photos.filter((p) => p.kind === kind).map((p) => p.path);
  const food = pathsOf('food'); // empty once the nightly cleanup has removed an unlisted item's photos
  const label = pathsOf('nutrition_label');
  const ingredients = pathsOf('ingredients');
  const expiry = pathsOf('expiry'); // only donations from earlier variations have one
  const donated = new Date(donation.donated_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.column}>
        <ThemedText themeColor="textSecondary">
          Donated by {donation.firstName ?? 'Someone'} · {donated}
        </ThemedText>
        {partial ? <Notice text="Offline: showing the saved summary. Open it online once to see everything." /> : null}
        {!partial && isUnlisted(donation) ? (
          <Notice text="This item is no longer listed in the fridge. Its photos are removed after it expires or after 2 months." />
        ) : null}

        <FormField label="Title">
          <ThemedText>{donation.item_name}</ThemedText>
        </FormField>

        {donation.food_type_name ? (
          <FormField label="Food type">
            <ThemedText>{donation.food_type_name}</ThemedText>
          </FormField>
        ) : null}

        {food.length > 0 ? (
          <FormField label="Food photos">
            <PhotoStrip paths={food} urls={photoUrls} />
          </FormField>
        ) : null}

        {label.length > 0 ? (
          <FormField label="Nutrition facts photo">
            <PhotoStrip paths={label} urls={photoUrls} size={200} />
          </FormField>
        ) : null}

        {ingredients.length > 0 ? (
          <FormField label="Ingredient list photo">
            <PhotoStrip paths={ingredients} urls={photoUrls} size={200} />
          </FormField>
        ) : null}

        {donation.barcode ? <PickNicSummary barcode={donation.barcode} allergens={allergens} /> : null}

        {expiry.length > 0 ? (
          <FormField label="Expiry date photo">
            <PhotoStrip paths={expiry} urls={photoUrls} />
          </FormField>
        ) : null}

        {donation.expires_on ? (
          <FormField label="Expiry date">
            <ThemedText>{formatDay(donation.expires_on)}</ThemedText>
          </FormField>
        ) : null}

        {donation.barcode ? (
          <FormField label="Barcode">
            <ThemedText>{donation.barcode}</ThemedText>
          </FormField>
        ) : null}

        {/* Donations made with an earlier form variation carry donor-entered allergens and nutrition facts */}
        {donation.allergens.length > 0 || donation.nutrition ? (
          <FormField label="Entered by the donor">
            {donation.allergens.length > 0 ? (
              <TagList labels={donation.allergens.map((a) => a.label)} empty="" />
            ) : null}
            {donation.nutrition ? (
              <NutritionTable
                values={donation.nutrition}
                servingQuantity={donation.nutrition.serving_quantity}
                servingUnit={donation.nutrition.serving_quantity_unit}
                servingSize={donation.nutrition.serving_size}
              />
            ) : null}
            {donation.nutrition?.source === 'open_food_facts' ? (
              <ThemedText type="small" themeColor="textSecondary">
                Nutrition data from Open Food Facts (ODbL)
              </ThemedText>
            ) : null}
          </FormField>
        ) : null}
      </View>
    </ScrollView>
  );
}

function Message({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <View style={styles.message}>
      <ThemedText themeColor="textSecondary" style={styles.center}>
        {text}
      </ThemedText>
      {onRetry ? <Button title="Try again" variant="secondary" onPress={onRetry} /> : null}
    </View>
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
  message: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingTop: Spacing.five,
    paddingHorizontal: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
});
