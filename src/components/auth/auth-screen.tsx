import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Mascot } from '@/components/brand/mascot';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BrandFonts, Spacing } from '@/constants/theme';

type AuthScreenProps = PropsWithChildren<{
  title: string;
  bubble: string; // what the mascot says above the form
  subtitle?: string;
  error?: string | null;
}>;

// Shared layout for sign-up, log-in and verify (onboard/2-sign-up-form.png): mascot with a speech bubble on top,
// then a bold title, a form-level error and the form itself
export function AuthScreen({ title, bubble, subtitle, error, children }: AuthScreenProps) {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            <View style={styles.column}>
              <Mascot bubble={bubble} width={200} />

              <View style={styles.header}>
                <ThemedText style={styles.title}>{title}</ThemedText>
                {subtitle ? <ThemedText themeColor="textSecondary">{subtitle}</ThemedText> : null}
              </View>

              {error ? (
                <ThemedView type="backgroundElement" style={styles.errorBanner}>
                  <ThemedText type="small" themeColor="danger">
                    {error}
                  </ThemedText>
                </ThemedView>
              ) : null}

              {children}
            </View>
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
  },
  title: {
    fontFamily: BrandFonts.bold,
    fontSize: 32,
    lineHeight: 42,
  },
  errorBanner: {
    padding: Spacing.three,
    borderRadius: Spacing.two,
  },
});
