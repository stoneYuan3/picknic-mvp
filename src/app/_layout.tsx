import { Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, useFonts } from '@expo-google-fonts/poppins';
import { DefaultTheme, Stack, ThemeProvider, usePathname, type Theme } from 'expo-router';
import Head from 'expo-router/head';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useEffectEvent } from 'react';
import { Platform } from 'react-native';

import { SplashIntro } from '@/components/splash-intro';
import { UpdateBanner } from '@/components/update-banner';
import { Colors } from '@/constants/theme';
import { registerServiceWorker, useAppUpdate } from '@/lib/app-update';
import { AuthProvider, useAuth } from '@/provider/auth-provider';

SplashScreen.preventAutoHideAsync();

// Forms where a reload would interrupt the user: a PWA update waits for the Update bar there (src/lib/app-update.web.ts)
const NO_AUTO_RELOAD_ROUTES = ['/donation/new', '/food-type/new', '/sign-up', '/account/name'];

// Light only for now (see Colors in constants/theme.ts); navigator backgrounds match the cream palette
const NAV_THEME: Theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: Colors.light.background, primary: Colors.light.primary },
};

export default function RootLayout() {
  // PWA: the service worker (dist/sw.js) only exists in production web builds; no-op elsewhere
  useEffect(() => registerServiceWorker(), []);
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
  const pathname = usePathname();
  const update = useAppUpdate();

  // Apply a ready update at app open / resume, unless the user is on a form; the bar below offers it then
  const applyIfSafe = useEffectEvent(() => {
    if (!NO_AUTO_RELOAD_ROUTES.includes(pathname)) update.apply();
  });
  useEffect(() => {
    if (update.ready && update.applyRequest > 0) applyIfSafe();
  }, [update.ready, update.applyRequest]);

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
          <Stack.Screen name="account/name" />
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
          <Stack.Screen name="sign-up" />
        </Stack.Protected>
      </Stack>
      <SplashIntro />
      {update.ready ? <UpdateBanner applying={update.applying} onUpdate={update.apply} /> : null}
    </>
  );
}
