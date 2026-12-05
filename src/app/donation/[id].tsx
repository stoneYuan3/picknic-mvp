import { Feather } from '@react-native-vector-icons/feather';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { FormField } from '@/components/donate/form-field';
import { Notice } from '@/components/donate/notice';
import { NutritionTable, TagList } from '@/components/donation/donation-details';
import { PhotoSlider, PhotoViewer, type GalleryPhoto } from '@/components/donation/photo-gallery';
import { PickNicSummary } from '@/components/donation/picknic-summary';
import { FoodPhoto } from '@/components/food/food-photo';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { DetailRow } from '@/components/ui/detail-row';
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

// Slider order (ui-fix-1205): the item, its nutrition label, its ingredients; an expiry photo only on donations
// from earlier variations
const PHOTO_ORDER: { kind: PhotoKind; label: string }[] = [
  { kind: 'food', label: 'Item' },
  { kind: 'nutrition_label', label: 'Nutrition facts' },
  { kind: 'ingredients', label: 'Ingredients' },
  { kind: 'expiry', label: 'Expiry date' },
];

// The photos take 40% of the screen, within these bounds (as on the food type page)
const HERO_MIN = 220;
const HERO_MAX = 360;
const SHEET_OVERLAP = 32;

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/feed');
}

// One donation, read-only, laid out like the food type page: the photos in a slider (tap for fullscreen), then the
// item, who donated it and when, its food type and best-before date, and the PickNic Summary for older donations
// with a barcode
export default function DonationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { donation, photoUrls, status, partial, reload } = useDonation(id);

  if (donation && status !== 'not_found') {
    return <Details donation={donation} photoUrls={photoUrls} partial={partial} />;
  }

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={goBack}
            style={[styles.back, { backgroundColor: theme.backgroundElement }]}>
            <Feather name="arrow-left" size={24} color={theme.text} />
          </Pressable>
        </View>

        {status === 'loading' ? <ActivityIndicator color={theme.primary} style={styles.loading} /> : null}
        {status === 'not_found' ? <Message text="This donation isn’t available." /> : null}
        {status === 'error' ? (
          <Message text="Couldn’t load this donation. Check your connection and try again." onRetry={reload} />
        ) : null}
      </SafeAreaView>
    </ThemedView>
  );
}

function Details({ donation, photoUrls, partial }: { donation: DonationDetail; photoUrls: Record<string, string>; partial: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { allergens } = useFoodCatalog();
  const [viewing, setViewing] = useState<number | null>(null);

  // Empty once the nightly cleanup has removed an unlisted item's photos
  const photos: GalleryPhoto[] = PHOTO_ORDER.flatMap(({ kind, label }) =>
    donation.photos.filter((p) => p.kind === kind).map((p) => ({ path: p.path, uri: photoUrls[p.path], label })),
  );
  const heroHeight = Math.min(HERO_MAX, Math.max(HERO_MIN, windowHeight * 0.4));
  const donated = new Date(donation.donated_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

  return (
    <ThemedView style={styles.fill}>
      <ScrollView style={styles.fill} contentContainerStyle={styles.scroll} bounces={false}>
        <View style={{ height: heroHeight, backgroundColor: theme.backgroundElement }}>
          {photos.length > 0 ? (
            <PhotoSlider
              photos={photos}
              height={heroHeight}
              dotsOffset={SHEET_OVERLAP + Spacing.three}
              onOpen={setViewing}
            />
          ) : (
            <FoodPhoto uri={null} />
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={goBack}
            style={[styles.back, styles.backOverlay, { top: insets.top + Spacing.three, backgroundColor: theme.background }]}>
            <Feather name="arrow-left" size={24} color={theme.text} />
          </Pressable>
        </View>

        <View style={[styles.sheet, { backgroundColor: theme.background, paddingBottom: insets.bottom + Spacing.five }]}>
          <View style={styles.heading}>
            <ThemedText type="subtitle">{donation.item_name}</ThemedText>
            <ThemedText themeColor="textSecondary">
              Donated by {donation.firstName ?? 'Someone'} · {donated}
            </ThemedText>
          </View>
          {partial ? <Notice text="Offline: showing the saved summary. Open it online once to see everything." /> : null}
          {!partial && isUnlisted(donation) ? (
            <Notice text="This item is no longer listed in the fridge. Its photos are removed after it expires or after 2 months." />
          ) : null}

          <View>
            {donation.food_type_name ? <DetailRow label="Food type" value={donation.food_type_name} /> : null}
            {donation.expires_on ? (
              <DetailRow label="Best before" value={formatDay(donation.expires_on)} last={!donation.barcode} />
            ) : null}
            {donation.barcode ? <DetailRow label="Barcode" value={donation.barcode} last /> : null}
          </View>

          {donation.barcode ? <PickNicSummary barcode={donation.barcode} allergens={allergens} /> : null}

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

      {viewing !== null ? <PhotoViewer photos={photos} startIndex={viewing} onClose={() => setViewing(null)} /> : null}
    </ThemedView>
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
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  // Round back button, as on the food type page
  back: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backOverlay: {
    position: 'absolute',
    left: Spacing.three,
  },
  loading: {
    marginTop: Spacing.five,
  },
  scroll: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  // Cream sheet with rounded top corners, overlapping the bottom of the photos
  sheet: {
    flexGrow: 1,
    marginTop: -SHEET_OVERLAP,
    borderTopLeftRadius: SHEET_OVERLAP,
    borderTopRightRadius: SHEET_OVERLAP,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    gap: Spacing.four,
  },
  heading: {
    gap: Spacing.two,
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
