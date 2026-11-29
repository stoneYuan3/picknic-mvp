import { ScrollView, StyleSheet, View } from 'react-native';

import { NotificationSwitch } from '@/components/notification-switch';
import { PendingUploads } from '@/components/pending-uploads';
import { ScreenHeader } from '@/components/screen-header';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { NavBumpOverhang, Spacing } from '@/constants/theme';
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

// Profile: pending uploads (offline queue), donation alerts, account and sign-out. Full profile and donation
// history come later.
export default function ProfileScreen() {
  const { session } = useAuth();

  return (
    <TabScreen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Profile" />
        <PendingUploads />
        <NotificationSwitch />
        <View style={styles.account}>
          <ThemedText themeColor="textSecondary">Signed in as {session?.user.email}</ThemedText>
          <Button title="Sign out" variant="secondary" onPress={signOut} />
        </View>
      </ScrollView>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.four,
    paddingBottom: Spacing.four + NavBumpOverhang,
  },
  account: {
    gap: Spacing.three,
  },
});
