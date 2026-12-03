import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { timeAgo, type AppNotification } from '@/lib/notifications';
import { DAILY_VOTES } from '@/lib/votes';

const FRIDGE_ICON = require('@/assets/images/ui/notification-fridge.png');
const TIMER_ICON = require('@/assets/images/ui/notification-timer.png');

type NotificationCardProps = {
  item: AppNotification;
  unread: boolean;
  onOpen: () => void; // the card's link ("View your fridge" / "Vote what you like")
};

function content(item: AppNotification) {
  if (item.kind === 'stocked') {
    return {
      icon: FRIDGE_ICON,
      title: 'Your pick was stocked!',
      body: `${item.foodTypeName} (your pick) was just added to the fridge.`,
      link: 'View your fridge',
    };
  }
  return {
    icon: TIMER_ICON,
    title: 'Daily votes have reset!',
    body: `You have ${DAILY_VOTES} new votes ready for today’s catalogue.`,
    link: 'Vote what you like',
  };
}

// One notification (Notification.png): icon, time ago, title, body and a teal link. Unread cards have a light teal
// fill and a yellow dot; every card has a teal bottom edge (draft-2-1202).
export function NotificationCard({ item, unread, onOpen }: NotificationCardProps) {
  const theme = useTheme();
  const { icon, title, body, link } = content(item);

  return (
    <View
      style={[styles.card, { backgroundColor: unread ? theme.primarySoft : theme.surface, borderBottomColor: theme.primary }]}>
      {unread ? (
        <View style={[styles.dot, { backgroundColor: theme.accent }]} accessibilityLabel="Unread" accessible />
      ) : null}
      <Image source={icon} style={styles.icon} contentFit="contain" />
      <View style={styles.text}>
        <ThemedText type="small">{timeAgo(item.at)}</ThemedText>
        <ThemedText style={styles.title}>{title}</ThemedText>
        <ThemedText style={styles.body}>{body}</ThemedText>
        <Pressable
          accessibilityRole="link"
          onPress={onOpen}
          hitSlop={8}
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <ThemedText style={[styles.linkText, { color: theme.primaryText }]}>{link} →</ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    paddingTop: Spacing.four,
    borderRadius: 16,
    borderBottomWidth: 6,
    boxShadow: '0 3px 6px rgba(0, 0, 0, 0.15)',
  },
  dot: {
    position: 'absolute',
    top: Spacing.three,
    right: Spacing.three,
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  icon: {
    width: 64,
    height: 64,
  },
  text: {
    flex: 1,
    gap: Spacing.one,
  },
  title: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 19,
    lineHeight: 26,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
  },
  link: {
    alignSelf: 'flex-end',
    paddingTop: Spacing.two,
  },
  linkText: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 16,
    lineHeight: 22,
  },
  pressed: {
    opacity: 0.7,
  },
});
