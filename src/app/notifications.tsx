import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { NotificationCard } from '@/components/notifications/notification-card';
import { PageScreen } from '@/components/page-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useNotifications } from '@/hooks/use-notifications';
import { useTheme } from '@/hooks/use-theme';
import { campusDayLabel } from '@/lib/campus-date';
import type { AppNotification, NotificationKind } from '@/lib/notifications';

const BACKGROUND = require('@/assets/images/ui/app-bg.png');

const FILTERS: { label: string; kind: NotificationKind | null }[] = [
  { label: 'All', kind: null },
  { label: 'Fridge Stock', kind: 'stocked' },
  { label: 'Votes', kind: 'reset' },
];

type Section = { day: string; items: AppNotification[] };

function byDay(items: AppNotification[]): Section[] {
  const sections: Section[] = [];
  for (const item of items) {
    const last = sections[sections.length - 1];
    if (last?.day === item.day) last.items.push(item);
    else sections.push({ day: item.day, items: [item] });
  }
  return sections;
}

// Notifications (draft-2-1202 Notification.png, on the APP BG pattern), opened from Home's bell: "Your pick was stocked!" and "Daily votes
// have reset!" for the last 30 campus days, grouped by day, with All / Fridge Stock / Votes filters. "View your
// fridge" opens My Picks for now; "Vote what you like" opens the Vote tab.
export default function NotificationsScreen() {
  const theme = useTheme();
  const { items, unread, unreadCount, loading, offline, reload, markRead, markAllRead } = useNotifications();
  const [kind, setKind] = useState<NotificationKind | null>(null);

  const sections = byDay(kind ? items.filter((item) => item.kind === kind) : items);

  function open(item: AppNotification) {
    markRead(item.id);
    router.push(item.kind === 'stocked' ? '/vote/my-picks' : '/vote');
  }

  return (
    <PageScreen
      title="Notifications"
      fallback="/"
      background={BACKGROUND}
      right={
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: unreadCount === 0 }}
          disabled={unreadCount === 0}
          onPress={markAllRead}
          hitSlop={8}
          style={({ pressed }) => [pressed && styles.pressed, unreadCount === 0 && styles.disabled]}>
          <ThemedText style={[styles.markAll, { color: theme.primaryText }]}>Mark all read</ThemedText>
        </Pressable>
      }>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
        {FILTERS.map((filter) => (
          <Chip key={filter.label} label={filter.label} selected={kind === filter.kind} onPress={() => setKind(filter.kind)} />
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {offline && items.length > 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            You’re offline. Showing your notifications from the last time you were connected.
          </ThemedText>
        ) : null}

        {sections.map((section) => (
          <View key={section.day} style={styles.section}>
            <ThemedText style={styles.day}>{campusDayLabel(section.day).toUpperCase()}</ThemedText>
            {section.items.map((item) => (
              <NotificationCard key={item.id} item={item} unread={unread.has(item.id)} onOpen={() => open(item)} />
            ))}
          </View>
        ))}

        {sections.length === 0 ? (
          loading ? (
            <ActivityIndicator color={theme.primary} style={styles.center} />
          ) : offline && items.length === 0 ? (
            <View style={styles.empty}>
              <ThemedText themeColor="textSecondary" style={styles.centerText}>
                Couldn’t load your notifications. Check your connection.
              </ThemedText>
              <Button title="Try again" variant="secondary" onPress={reload} />
            </View>
          ) : (
            <ThemedText themeColor="textSecondary" style={[styles.centerText, styles.center]}>
              No notifications yet.
            </ThemedText>
          )
        ) : null}
      </ScrollView>
    </PageScreen>
  );
}

const styles = StyleSheet.create({
  markAll: {
    fontSize: 16,
    lineHeight: 22,
  },
  // ScrollView defaults to flexShrink 1, so the list below squashed the chips (IMG_4723.png); same fix as CategoryChips
  chipsScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  chips: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
  },
  list: {
    gap: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
  },
  section: {
    gap: Spacing.three,
  },
  day: {
    fontFamily: BrandFonts.medium,
    fontSize: 17,
    lineHeight: 24,
  },
  empty: {
    gap: Spacing.three,
    paddingVertical: Spacing.five,
  },
  center: {
    paddingVertical: Spacing.five,
  },
  centerText: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.5,
  },
});
