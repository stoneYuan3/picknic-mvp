import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

// Placeholder so the (auth) group has a route; replaced by the real sign-in screen in B6
export default function SignInScreen() {
  return (
    <ThemedView style={styles.container}>
      <ThemedText type="subtitle">Sign in</ThemedText>
      <ThemedText themeColor="textSecondary">Coming in B6</ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
});
