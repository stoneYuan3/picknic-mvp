import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { FloatingMascot, MASCOT_CLEARANCE } from '@/components/brand/floating-mascot';
import { AllCaughtUpCard } from '@/components/home/all-caught-up-card';
import { DonationTile } from '@/components/home/donation-tile';
import { PosterCarousel } from '@/components/home/poster-carousel';
import { NotificationPrompt } from '@/components/notification-prompt';
import { ScreenHeader } from '@/components/screen-header';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { PlaceholderTile } from '@/components/ui/placeholder-tile';
import { BrandFonts, Spacing } from '@/constants/theme';
import { formatCountdown, useCountdownToCampusMidnight } from '@/hooks/use-countdown';
import { useFridgeFeed } from '@/hooks/use-fridge-feed';
import { useNotifications } from '@/hooks/use-notifications';
import { useTodayVote } from '@/hooks/use-today-vote';
import { addDays, campusToday } from '@/lib/campus-date';
import type { FeedItem } from '@/lib/donations/feed';

const BELL = require('@/assets/images/ui/notification-bell.svg');
const BELL_UNREAD = require('@/assets/images/ui/notification-bell-active.svg'); // same bell with a red dot
const COLUMNS = 3;
const RECENT_COUNT = 3;
const QUICK_PICK_COUNT = 6;
const QUICK_PICK_DAYS = 7; // "close to expiry": best before within this many days from today

// Pads with null up to `slots`, so a row always has the same number of cells and tiles keep their width
function padRow(items: FeedItem[], slots: number): (FeedItem | null)[] {
  return [...items, ...Array(Math.max(0, slots - items.length)).fill(null)];
}

function rows<T>(cells: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < cells.length; i += COLUMNS) out.push(cells.slice(i, i + COLUMNS));
  return out;
}

// YYYY-MM-DD read as a calendar date (noon avoids a timezone shift to the previous day)
function bestBefore(date: string): string {
  const day = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `Best before ${day}`;
}

// Home (home.png, note-home.txt, draft-2 Home.png): posters, the 3 most recent donations (with none, 3 mascot
// placeholders; with 1–2, the empty slots stay blank, ui-fix-1208) and up to 6 whose best-before is within a week, soonest first ("All Caught up!" when none).
// Everything comes from the cached Fridge feed, so it shows offline too.
export default function HomeScreen() {
  const { items, photoUrls, error, offline, reload } = useFridgeFeed();
  const { left: votesLeft, refresh: refreshVote } = useTodayVote();
  const countdown = useCountdownToCampusMidnight(votesLeft === 0, refreshVote);
  const { unreadCount } = useNotifications();

  const recent = items.slice(0, RECENT_COUNT);
  // YYYY-MM-DD compares as text. Older saved copies of the feed have no expires_on: they're left out.
  const today = campusToday();
  const soon = addDays(today, QUICK_PICK_DAYS);
  const quickPick = items
    .filter((item): item is FeedItem & { expires_on: string } => !!item.expires_on && item.expires_on >= today && item.expires_on <= soon)
    .sort((a, b) => a.expires_on.localeCompare(b.expires_on))
    .slice(0, QUICK_PICK_COUNT);

  const open = (item: FeedItem) => router.push({ pathname: '/donation/[id]', params: { id: item.id } });
  const photoOf = (item: FeedItem) => (item.photo_path ? photoUrls[item.photo_path] : undefined);

  return (
    <TabScreen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
              onPress={() => router.push('/notifications')}
              hitSlop={8}
              style={({ pressed }) => pressed && styles.pressed}>
              <Image source={unreadCount > 0 ? BELL_UNREAD : BELL} style={styles.bell} contentFit="contain" />
            </Pressable>
          }
        />

        <PosterCarousel />

        {offline ? (
          <ThemedText type="small" themeColor="textSecondary">
            Offline: showing the saved donations.
          </ThemedText>
        ) : null}
        {error && items.length === 0 ? (
          <View style={styles.error}>
            <ThemedText themeColor="textSecondary">{error}</ThemedText>
            <Button title="Try again" variant="secondary" onPress={reload} />
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <ThemedText style={styles.sectionTitle}>Recent</ThemedText>
            <Link href="/feed" accessibilityRole="link">
              <ThemedText type="smallBold" themeColor="primaryText">
                View All
              </ThemedText>
            </Link>
          </View>
          <View style={styles.row}>
            {padRow(recent, RECENT_COUNT).map((item, i) =>
              item ? (
                <DonationTile key={item.id} item={item} photoUrl={photoOf(item)} onPress={() => open(item)} />
              ) : recent.length > 0 ? (
                <View key={`blank-${i}`} style={styles.blank} />
              ) : (
                <PlaceholderTile key={`placeholder-${i}`} caption="The fridge is quiet right now!" />
              ),
            )}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Quick Pick</ThemedText>
          <ThemedText>Food is getting expired soon. Grab what you need and share with your friend.</ThemedText>
          {quickPick.length === 0 ? <AllCaughtUpCard /> : null}
          {/* A short last row stays blank (no placeholders) so the tiles keep a third of the width */}
          {rows(padRow(quickPick, Math.ceil(quickPick.length / COLUMNS) * COLUMNS)).map((row, r) => (
            <View key={r} style={styles.row}>
              {row.map((item, i) =>
                item ? (
                  <DonationTile
                    key={item.id}
                    item={item}
                    photoUrl={photoOf(item)}
                    caption={item.expires_on ? bestBefore(item.expires_on) : undefined}
                    onPress={() => open(item)}
                  />
                ) : (
                  <View key={`blank-${i}`} style={styles.blank} />
                ),
              )}
            </View>
          ))}
        </View>
      </ScrollView>
      <FloatingMascot bubble={
          votesLeft === 0
            ? (
              <View style={styles.countdown}>
                <ThemedText type="small">Your voting starts in</ThemedText>
                <ThemedText style={styles.countdownTime}>{formatCountdown(countdown)}</ThemedText>
              </View>
            )
            : `You have ${votesLeft} ${votesLeft === 1 ? 'vote' : 'votes'} today!`
        }
        bubbleAlign={votesLeft === 0 ? 'center' : undefined} // the countdown sits level with the basket's middle
      />
      <NotificationPrompt />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.four,
    paddingBottom: MASCOT_CLEARANCE,
  },
  bell: {
    width: 40,
    height: 40,
  },
  pressed: {
    opacity: 0.7,
  },
  error: {
    gap: Spacing.two,
    alignItems: 'flex-start',
  },
  section: {
    gap: Spacing.three,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: BrandFonts.medium,
    fontSize: 24,
    lineHeight: 32,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  blank: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  countdown: {alignItems: 'center'},
  countdownTime: { fontFamily: BrandFonts.bold, fontSize: 18, lineHeight: 28 }
});
