import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

type AuthScreenProps = PropsWithChildren<{
  subtitle: string;
  error?: string | null;
}>;

// Shared layout for the (auth) screens: brand title, subtitle, form-level error and the form itself
export function AuthScreen({ subtitle, error, children }: AuthScreenProps) {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled">
            <ThemedView style={styles.column}>
              <ThemedView style={styles.header}>
                <ThemedText type="subtitle" themeColor="primary">
                  PickNic
                </ThemedText>
                <ThemedText themeColor="textSecondary">{subtitle}</ThemedText>
              </ThemedView>

              {error ? (
                <ThemedView type="backgroundElement" style={styles.errorBanner}>
                  <ThemedText type="small" themeColor="danger">
                    {error}
                  </ThemedText>
                </ThemedView>
              ) : null}

              {children}
            </ThemedView>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.four,
  },
  column: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.one,
    marginBottom: Spacing.two,
  },
  errorBanner: {
    padding: Spacing.three,
    borderRadius: Spacing.two,
  },
});
