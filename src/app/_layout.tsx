import { Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, useFonts } from '@expo-google-fonts/poppins';
import { DefaultTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import Head from 'expo-router/head';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { SplashIntro } from '@/components/splash-intro';
import { Colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/provider/auth-provider';

SplashScreen.preventAutoHideAsync();

// PWA: the service worker (dist/sw.js from scripts/pwa/generate-sw.mjs) only exists in production web builds
function useServiceWorker() {
  useEffect(() => {
    if (Platform.OS !== 'web' || __DEV__ || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  }, []);
}

// Light only for now (see Colors in constants/theme.ts); navigator backgrounds match the cream palette
const NAV_THEME: Theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: Colors.light.background, primary: Colors.light.primary },
};

export default function RootLayout() {
  useServiceWorker();
  return (
    <ThemeProvider value={NAV_THEME}>
      {Platform.OS === 'web' ? (
        <Head>
          <link rel="manifest" href="/manifest.json" />
          <meta name="theme-color" content="#61B9B0" />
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
  const [fontsLoaded, fontError] = useFonts({ Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold });

  // Keep the native splash up until the fonts are ready; the splash intro hides it on layout.
  // If they fail to load (e.g. offline without the service worker cache), carry on with system fonts.
  if (!fontsLoaded && !fontError) return null;

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        {/* Logged-out visits to app screens (/, /donate, deep links) go to Welcome, not whichever auth screen the router picks */}
        <Stack.Protected guard={!!session} redirectTo="/welcome">
          <Stack.Screen name="(app)" />
          <Stack.Screen name="feed" />
          <Stack.Screen name="donate/voted" />
          <Stack.Screen name="vote/my-picks" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="account/nickname" />
          <Stack.Screen name="account/password" />
          <Stack.Screen name="food-type/[id]" />
          {/* Full pages with the nav bar (StaticNavBar), not modals */}
          <Stack.Screen name="food-type/new" />
          <Stack.Screen name="donation/new" />
          <Stack.Screen name="donation/success" />
          <Stack.Screen name="donation/[id]" />
        </Stack.Protected>
        {/* First allowed screen is the redirect target, so Welcome comes first */}
        <Stack.Protected guard={!session}>
          <Stack.Screen name="welcome" />
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-up" />
          <Stack.Screen name="verify" />
          <Stack.Screen name="forgot-password" />
        </Stack.Protected>
      </Stack>
      <SplashIntro />
    </>
  );
}
