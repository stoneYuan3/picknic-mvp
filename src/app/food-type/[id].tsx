import { Feather } from '@react-native-vector-icons/feather';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StaticNavBar } from '@/components/app-tabs';
import { Mascot } from '@/components/brand/mascot';
import { FoodPhoto } from '@/components/food/food-photo';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { DetailRow } from '@/components/ui/detail-row';
import { ConfirmDialog } from '@/components/vote/confirm-dialog';
import { BrandFonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { formatCountdown, useCountdownToCampusMidnight } from '@/hooks/use-countdown';
import { useFoodCatalog } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { useTodayVote } from '@/hooks/use-today-vote';
import { foodPhotoUrl } from '@/lib/food-photos';
import { castVote, VoteError } from '@/lib/votes';

// Food type page (draft-2-1202 Item detail page.png): photo (or the mascot placeholder) with the basket saying the
// calories of one serving, then Pack Size and Donation Standard, and where one of today's 3 votes is cast.
// The buttons are pinned below the scrolling details so they're on screen on short phones too (ui-fix-1205).
// After voting it returns to the Vote page with ?voted=<id>&left=<n>, which shows the confirmation. The nav bar shows
// with Vote highlighted (designer, 2026-12-08), like the donation and Request forms; the buttons are medium weight.
export default function FoodTypeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const heroHeight = Math.min(HERO_MAX, Math.max(HERO_MIN, windowHeight * 0.4));
  const { foodTypes, loading } = useFoodCatalog();
  const { picks, left, setVoted, refresh } = useTodayVote();
  const countdown = useCountdownToCampusMidnight(left === 0, refresh);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const foodType = foodTypes.find((t) => t.id === id);
  const uri = foodPhotoUrl(foodType?.photo_path ?? null);

  function back() {
    if (router.canGoBack()) router.back();
    else router.replace('/vote');
  }

  async function confirmVote() {
    if (!foodType) return;
    setBusy(true);
    setError(null);
    try {
      await castVote(foodType.id);
      setVoted(foodType.id);
      setConfirming(false);
      router.navigate({ pathname: '/vote', params: { voted: foodType.id, left: String(Math.max(0, left - 1)) } });
    } catch (e) {
      setError(e instanceof VoteError ? e.message : 'Couldn’t save your vote. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ThemedView style={styles.fill}>
      <View style={styles.form}>
        <ScrollView style={styles.fill} contentContainerStyle={styles.scroll} bounces={false}>
          <View style={[styles.hero, { height: heroHeight, backgroundColor: theme.backgroundElement }]}>
            {foodType || !loading ? <FoodPhoto uri={uri} /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={back}
              style={[styles.back, { top: insets.top + Spacing.three, backgroundColor: theme.background }]}>
              <Feather name="arrow-left" size={24} color={theme.text} />
            </Pressable>
            <Mascot
              width={120}
              height={95}
              bubble={foodType?.calories != null ? `Calories: ${foodType.calories}` : undefined}
              style={styles.mascot}
            />
          </View>

          <View style={[styles.sheet, { backgroundColor: theme.background }]}>
            {foodType ? (
              <>
                <ThemedText style={styles.name}>{foodType.name}</ThemedText>
                <ThemedText style={styles.details}>Details:</ThemedText>
                <View>
                  {foodType.package_size ? (
                    <DetailRow label="Pack Size" value={foodType.package_size} last={!foodType.donation_standard} />
                  ) : null}
                  {foodType.donation_standard ? (
                    <DetailRow label="Donation Standard" value={foodType.donation_standard} last />
                  ) : null}
                </View>
              </>
            ) : loading ? (
              <ActivityIndicator color={theme.primary} />
            ) : (
              <ThemedText themeColor="textSecondary" style={styles.center}>
                This food type isn’t available.
              </ThemedText>
            )}
          </View>
        </ScrollView>

        {foodType ? (
          <View style={styles.action}>
            {picks.includes(foodType.id) ? (
              <Button title="You voted for this today" disabled labelStyle={styles.buttonLabel} />
            ) : left > 0 ? (
              <Button title="Vote for this item" onPress={() => setConfirming(true)} labelStyle={styles.buttonLabel} />
            ) : (
              <Button title="No votes left today" disabled labelStyle={styles.buttonLabel} />
            )}
            {left === 0 ? (
              <ThemedText themeColor="textSecondary" style={styles.center}>
                Next vote in {formatCountdown(countdown)}
              </ThemedText>
            ) : null}
            <Button title="Close" variant="secondary" onPress={back} labelStyle={styles.buttonLabel} />
          </View>
        ) : null}
      </View>
      {/* Interactive: a tab leaves the page at once */}
      <StaticNavBar active="vote" />

      <ConfirmDialog
        visible={confirming}
        foodName={foodType?.name ?? 'this item'}
        voteNumber={picks.length + 1}
        leftAfter={Math.max(0, left - 1)}
        busy={busy}
        error={error}
        onConfirm={confirmVote}
        onCancel={() => {
          setConfirming(false);
          setError(null);
        }}
      />
    </ThemedView>
  );
}

// The photo takes 40% of the screen, within these bounds
const HERO_MIN = 220;
const HERO_MAX = 360;

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  hero: {
    overflow: 'hidden',
  },
  back: {
    position: 'absolute',
    left: Spacing.three,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascot: {
    position: 'absolute',
    right: 10,
    bottom: 40, // clear of the sheet's rounded top
  },
  // Cream sheet with rounded top corners, overlapping the bottom of the photo
  sheet: {
    flexGrow: 1,
    marginTop: -32,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
    gap: Spacing.three,
  },
  name: {
    fontFamily: BrandFonts.bold,
    fontSize: 26,
    lineHeight: 34,
  },
  details: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 22,
    lineHeight: 30,
  },
  // Above StaticNavBar, its later sibling, so the buttons cover the active tab's bump (as on the forms)
  form: {
    flex: 1,
    zIndex: 1,
  },
  // Pinned below the scroll, in the same column as the sheet, 24px above the nav bar's teal top (Figma), clear of
  // the active tab's bump; the nav bar owns the bottom inset. No background: the page behind is the same cream, and
  // a filled padding strip would cover the top of the active tab's icon
  action: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.two,
  },
  buttonLabel: {
    fontFamily: BrandFonts.medium,
  },
  center: {
    textAlign: 'center',
  },
});
