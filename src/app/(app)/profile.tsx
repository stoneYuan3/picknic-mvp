import { ScrollView, StyleSheet, View } from 'react-native';

import { PendingUploads } from '@/components/pending-uploads';
import { ScreenHeader } from '@/components/screen-header';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/provider/auth-provider';

// Profile: pending uploads (offline queue), account and sign-out. Full profile and donation history come later.
export default function ProfileScreen() {
  const { session } = useAuth();

  return (
    <TabScreen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Profile" />
        <PendingUploads />
        <View style={styles.account}>
          <ThemedText themeColor="textSecondary">Signed in as {session?.user.email}</ThemedText>
          <Button title="Sign out" variant="secondary" onPress={() => supabase.auth.signOut()} />
        </View>
      </ScrollView>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.four,
    paddingBottom: Spacing.four,
  },
  account: {
    gap: Spacing.three,
  },
});
