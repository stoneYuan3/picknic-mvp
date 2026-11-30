import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { NotificationSwitch } from '@/components/notification-switch';
import { PendingUploads } from '@/components/pending-uploads';
import { ScreenHeader } from '@/components/screen-header';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { BrandFonts, NavBumpOverhang, Spacing } from '@/constants/theme';
import { useProfile } from '@/hooks/use-profile';
import { useTheme } from '@/hooks/use-theme';
import { disablePush } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/provider/auth-provider';

const SIGN_OUT_PUSH_TIMEOUT_MS = 3000;

// Stop this device's alerts before signing out, so the next account on a shared phone doesn't get them.
// Bounded so an offline sign-out isn't held up; a leftover server row is pruned on the next push (410).
async function signOut() {
  await Promise.race([disablePush(), new Promise((resolve) => setTimeout(resolve, SIGN_OUT_PUSH_TIMEOUT_MS))]);
  await supabase.auth.signOut();
}

// Profile: account (nickname, email, password), pending uploads (offline queue), donation alerts and sign-out.
// Donation history comes later. Arriving with ?changed=password (after changing it) shows a confirmation.
export default function ProfileScreen() {
  const { session } = useAuth();
  const { profile } = useProfile();
  const { changed } = useLocalSearchParams<{ changed?: string }>();
  const theme = useTheme();

  return (
    <TabScreen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Profile" />

        {changed === 'password' ? (
          <View style={[styles.notice, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}>
            <ThemedText style={styles.noticeText}>Password changed.</ThemedText>
            <Pressable accessibilityRole="button" onPress={() => router.setParams({ changed: undefined })} hitSlop={8}>
              <ThemedText type="smallBold" themeColor="primaryText">
                OK
              </ThemedText>
            </Pressable>
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          <ThemedText style={styles.cardTitle}>Account</ThemedText>
          <AccountRow label="Nickname" value={profile?.nickname ?? '…'} change="/account/nickname" />
          <AccountRow label="Email" value={session?.user.email ?? ''} />
          <AccountRow label="Password" value="••••••••" change="/account/password" last />
        </View>

        <PendingUploads />
        <NotificationSwitch />
        <Button title="Sign out" variant="secondary" onPress={signOut} />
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
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  noticeText: {
    flex: 1,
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
