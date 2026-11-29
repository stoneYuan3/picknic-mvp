import { Link, router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Logo } from '@/components/brand/logo';
import { Tagline } from '@/components/brand/tagline';
import { Wordmark } from '@/components/brand/wordmark';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { BrandFonts, Spacing } from '@/constants/theme';

// Welcome (onboard/1-get-started.png): first screen when signed out
export default function WelcomeScreen() {
  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.brand}>
            <Logo height={240} />
            <ThemedText style={styles.welcome}>Welcome to</ThemedText>
            <Wordmark width={250} />
            <Tagline />
          </View>

          <View style={styles.actions}>
            <Button title="Get Started" onPress={() => router.push('/sign-up')} />
            <ThemedText themeColor="textSecondary" style={styles.center}>
              Already have an account?{' '}
              <Link href="/sign-in">
                <ThemedText themeColor="primaryText" style={styles.link}>
                  Log in
                </ThemedText>
              </Link>
            </ThemedText>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: Spacing.five,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    padding: Spacing.four,
  },
  brand: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  welcome: {
    fontFamily: BrandFonts.bold,
    fontSize: 36,
    lineHeight: 46,
    marginTop: Spacing.three,
  },
  actions: {
    gap: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
  link: {
    fontFamily: BrandFonts.medium,
  },
});
