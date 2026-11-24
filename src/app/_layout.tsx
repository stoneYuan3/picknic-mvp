import {
  FamiljenGrotesk_400Regular,
  FamiljenGrotesk_500Medium,
  FamiljenGrotesk_600SemiBold,
  FamiljenGrotesk_700Bold,
  useFonts,
} from '@expo-google-fonts/familjen-grotesk';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import Head from 'expo-router/head';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthProvider, useAuth } from '@/provider/auth-provider';

SplashScreen.preventAutoHideAsync();

// PWA: the service worker (dist/sw.js from scripts/pwa/generate-sw.mjs) only exists in production web builds
function useServiceWorker() {
  useEffect(() => {
    if (Platform.OS !== 'web' || __DEV__ || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  }, []);
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  useServiceWorker();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {Platform.OS === 'web' ? (
        <Head>
          <link rel="manifest" href="/manifest.json" />
          <meta name="theme-color" content="#1F5A3A" />
          <link rel="apple-touch-icon" href="/icons/icon-180.png" />
          <meta name="apple-mobile-web-app-capable" content="yes" />
        </Head>
      ) : null}
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}

function RootNavigator() {
  const { session } = useAuth();
  const [fontsLoaded, fontError] = useFonts({
    FamiljenGrotesk_400Regular,
    FamiljenGrotesk_500Medium,
    FamiljenGrotesk_600SemiBold,
    FamiljenGrotesk_700Bold,
  });

  // Keep the native splash up until the fonts are ready; the overlay hides it on layout.
  // If they fail to load (e.g. offline without the service worker cache), carry on with system fonts.
  if (!fontsLoaded && !fontError) return null;

  return (
    <>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }}>
        {/* Logged-out visits to app screens (/, /donate, deep links) go to sign-in, not whichever auth screen the router picks */}
        <Stack.Protected guard={!!session} redirectTo="/sign-in">
          <Stack.Screen name="(app)" />
          <Stack.Screen name="donation/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="donation/[id]" />
        </Stack.Protected>
        {/* First allowed screen is the redirect target, so sign-in comes first */}
        <Stack.Protected guard={!session}>
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-up" />
          <Stack.Screen name="verify" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
