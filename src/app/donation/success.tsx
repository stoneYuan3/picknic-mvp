import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Mascot } from '@/components/brand/mascot';
import { DonationCard } from '@/components/donate/donation-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { BrandFonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { useFoodCatalog } from '@/hooks/use-food-catalog';
import { foodPhotoUrl } from '@/lib/food-photos';

const MAP = require('@/assets/images/ui/map-placeholder.png');
const MAP_HEIGHT_RATIO = 336 / 874; // design: a 336pt map on an 874pt-tall screen
// Where donors drop the food off. The map is a placeholder for now; update both once the fridge's spot is final.
const FRIDGE_LOCATION = 'Community Office';

type SubmittedItem = { foodTypeId: string | null; itemName: string; expiresOn: string | null };

function parseItems(raw: string | undefined): SubmittedItem[] {
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Donation Submitted (Donation – Success.png): shown after "Share donation". The items are queued and upload in the
// background (Profile -> Pending uploads), so the cards here are a read-only summary passed from the flow.
// Full screen, no tab bar, like the rest of the flow.
export default function DonationSuccessScreen() {
  const { items: raw } = useLocalSearchParams<{ items?: string }>();
  const { foodTypes, categories } = useFoodCatalog();
  const { height: windowHeight } = useWindowDimensions();
  const items = parseItems(raw);

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView edges={['bottom']} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={[styles.map, { height: windowHeight * MAP_HEIGHT_RATIO }]}>
            <Image source={MAP} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel="Map to the fridge" />
            <Mascot
              width={150}
              style={styles.mascot}
              bubble={
                <ThemedText type="small" style={styles.bubble}>
                  {`Location\n${FRIDGE_LOCATION}`}
                </ThemedText>
              }
            />
          </View>

          <View style={styles.column}>
            <View style={styles.heading}>
              <ThemedText style={styles.title}>Donation Submitted</ThemedText>
              <ThemedText style={styles.subtitle}>Thank you. Someone will really appreciate it.</ThemedText>
            </View>

            {items.map((item, index) => {
              const foodType = foodTypes.find((t) => t.id === item.foodTypeId);
              const category = categories.find((c) => c.id === foodType?.category_id);
              return (
                <DonationCard
                  key={index}
                  foodTypeName={foodType?.name}
                  category={category?.name}
                  itemName={item.itemName}
                  expiresOn={item.expiresOn}
                  sealed // only sealed items can be submitted
                  thumbUri={foodPhotoUrl(foodType?.photo_path ?? null)}
                />
              );
            })}

            <View style={styles.actions}>
              <View style={styles.action}>
                <Button title="Home" variant="secondary" onPress={() => router.replace('/')} />
              </View>
              <View style={styles.action}>
                <Button title="Donate more" onPress={() => router.replace('/donate')} />
              </View>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  scroll: {
    paddingBottom: Spacing.five,
  },
  map: {
    width: '100%',
  },
  mascot: {
    position: 'absolute',
    right: Spacing.three,
    bottom: Spacing.three,
  },
  bubble: {
    textAlign: 'center',
  },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.four,
    gap: Spacing.four,
  },
  heading: {
    alignItems: 'center',
    gap: Spacing.two,
  },
  title: {
    fontFamily: BrandFonts.bold,
    fontSize: 30,
    lineHeight: 40,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  action: {
    flex: 1,
  },
});
