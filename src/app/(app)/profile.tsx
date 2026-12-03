import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { NotificationSwitch } from '@/components/notification-switch';
import { PendingUploads } from '@/components/pending-uploads';
import { ScreenHeader } from '@/components/screen-header';
import { StudySessionCard } from '@/components/study-session-card';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { BrandFonts, NavBumpOverhang, Spacing } from '@/constants/theme';
import { useProfile } from '@/hooks/use-profile';
import { useTheme } from '@/hooks/use-theme';

// Profile: account (first and last name, the only thing a user can change), pending uploads (offline queue) and
// donation alerts, plus the user-test session card in test builds. There is no sign-out: accounts hold nothing valuable and stay signed in. Donation history comes
// later.
export default function ProfileScreen() {
  const { profile } = useProfile();
  const theme = useTheme();

  return (
    <TabScreen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Profile" />

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          <ThemedText style={styles.cardTitle}>Account</ThemedText>
          <AccountRow label="First name" value={profile?.first_name ?? '…'} change="/account/name" />
          <AccountRow label="Last name" value={profile ? (profile.last_name ?? '') : '…'} change="/account/name" last />
        </View>

        <PendingUploads />
        <NotificationSwitch />
        <StudySessionCard />
      </ScrollView>
    </TabScreen>
  );
}

function AccountRow({ label, value, change, last }: { label: string; value: string; change?: Href; last?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: theme.line }]}>
      <View style={styles.rowText}>
        <ThemedText type="small" themeColor="textSecondary">
          {label}
        </ThemedText>
        <ThemedText numberOfLines={1}>{value}</ThemedText>
      </View>
      {change ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Change ${label.toLowerCase()}`}
          onPress={() => router.push(change)}
          hitSlop={8}>
          <ThemedText type="smallBold" themeColor="primaryText">
            Change
          </ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.four,
    paddingBottom: Spacing.four + NavBumpOverhang,
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  cardTitle: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 18,
    lineHeight: 26,
    marginBottom: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  rowText: {
    flex: 1,
    gap: Spacing.half,
  },
});
