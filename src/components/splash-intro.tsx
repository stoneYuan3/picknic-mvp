import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Logo } from '@/components/brand/logo';
import { Tagline } from '@/components/brand/tagline';
import { Wordmark } from '@/components/brand/wordmark';
import { useTheme } from '@/hooks/use-theme';

const MIN_VISIBLE_MS = 900;
const FADE_MS = 300;

// Starting screen on every cold start (onboard/0-starting-splash-screen.png): logo, wordmark and tagline over the
// app, then a fade. Mounted once fonts are ready; it takes over from the native splash, which hides on layout.
export function SplashIntro() {
  const theme = useTheme();
  const [visible, setVisible] = useState(true);
  const opacity = useSharedValue(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      opacity.set(
        withTiming(0, { duration: FADE_MS }, (finished) => {
          if (finished) scheduleOnRN(setVisible, false);
        }),
      );
    }, MIN_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [opacity]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  if (!visible) return null;

  return (
    <Animated.View
      style={[styles.overlay, { backgroundColor: theme.background }, fade]}
      onLayout={() => void SplashScreen.hideAsync().catch(() => {})}>
      <View style={styles.content}>
        <Logo height={240} />
        <Wordmark width={280} />
        <Tagline />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1000,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    gap: 24,
    paddingHorizontal: 24,
  },
});
