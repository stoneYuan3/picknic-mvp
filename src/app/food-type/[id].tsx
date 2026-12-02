import { Feather } from '@react-native-vector-icons/feather';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Mascot } from '@/components/brand/mascot';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/vote/confirm-dialog';
import { BrandFonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { formatCountdown, useCountdownToCampusMidnight } from '@/hooks/use-countdown';
import { useFoodCatalog } from '@/hooks/use-food-catalog';
import { useTheme } from '@/hooks/use-theme';
import { useTodayVote } from '@/hooks/use-today-vote';
import { foodPhotoUrl } from '@/lib/food-photos';
import { DIETARY_LABELS } from '@/lib/food-types';
import { castVote, DAILY_VOTES, VoteError } from '@/lib/votes';

// Food type page (new-vote-ui/Item detail page*.png): photo, details, and where one of today's 3 votes is cast.
// After voting it returns to the Vote page with ?voted=<id>&left=<n>, which shows the confirmation.
export default function FoodTypeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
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
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        <View style={[styles.hero, { backgroundColor: theme.backgroundElement }]}>
          {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={back}
            style={[styles.back, { top: insets.top + Spacing.three, backgroundColor: theme.background }]}>
            <Feather name="arrow-left" size={24} color={theme.text} />
          </Pressable>
          <Mascot width={120} height={95} style={styles.mascot} />
        </View>

        <View style={[styles.sheet, { backgroundColor: theme.background, paddingBottom: insets.bottom + Spacing.four }]}>
          {foodType ? (
            <>
              <ThemedText style={styles.name}>{foodType.name}</ThemedText>
              <ThemedText style={styles.details}>Details:</ThemedText>
              <View>
                {foodType.dietary ? <DetailRow label="Dietary" value={DIETARY_LABELS[foodType.dietary]} /> : null}
                {foodType.donation_standard ? (
                  <DetailRow label="Donation Standard" value={foodType.donation_standard} last />
                ) : null}
              </View>

              <View style={styles.action}>
                {picks.includes(foodType.id) ? (
                  <Button title="You voted for this today" disabled />
                ) : left > 0 ? (
                  <Button title="Vote for this item" onPress={() => setConfirming(true)} />
                ) : (
                  <Button title="No votes left today" disabled />
                )}
                {left === 0 ? (
                  <ThemedText themeColor="textSecondary" style={styles.center}>
                    Next vote in {formatCountdown(countdown)}
                  </ThemedText>
                ) : null}
                <Button title="Close" variant="secondary" onPress={back} />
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

      <ConfirmDialog
        visible={confirming}
        title={`Use 1 of your ${DAILY_VOTES} daily votes?`}
        message={
          <>
            You are voting for <ThemedText style={styles.bold}>{(foodType?.name ?? 'this item').toUpperCase()}</ThemedText>.
            Once confirmed, this vote is locked in until tomorrow.
          </>
        }
        note={
          left > 1
            ? `(${left - 1} ${left - 1 === 1 ? 'vote' : 'votes'} remaining after this)`
            : '(this is your last vote today)'
        }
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

function DetailRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, !last && { borderBottomWidth: 1.5, borderBottomColor: theme.primary }]}>
      <ThemedText style={styles.rowLabel}>{label}</ThemedText>
      <ThemedText style={styles.rowValue}>{value}</ThemedText>
    </View>
  );
}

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
    height: 360,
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
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.four,
    paddingVertical: Spacing.three,
    marginHorizontal: Spacing.two,
  },
  rowLabel: {
    fontSize: 18,
    lineHeight: 26,
    flexShrink: 0,
    maxWidth: '40%',
  },
  rowValue: {
    flex: 1,
    fontSize: 18,
    lineHeight: 26,
    textAlign: 'right',
  },
  action: {
    marginTop: 'auto',
    paddingTop: Spacing.four,
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  bold: {
    fontFamily: BrandFonts.bold,
    fontSize: 17,
    lineHeight: 26,
  },
});
