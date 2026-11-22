import { StyleSheet, View } from 'react-native';

import { ScreenHeader } from '@/components/screen-header';
import { TabScreen } from '@/components/tab-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/provider/auth-provider';

// Profile: placeholder for the user's profile and donation history; only account + sign-out for now
export default function ProfileScreen() {
  const { session } = useAuth();

  return (
    <TabScreen>
      <ScreenHeader title="Profile" />
      <View style={styles.account}>
        <ThemedText themeColor="textSecondary">Signed in as {session?.user.email}</ThemedText>
        <Button title="Sign out" variant="secondary" onPress={() => supabase.auth.signOut()} />
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  account: {
    gap: Spacing.three,
    paddingTop: Spacing.three,
  },
});
