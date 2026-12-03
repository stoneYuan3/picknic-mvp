import { Feather } from '@react-native-vector-icons/feather';
import { Image, type ImageSource } from 'expo-image';
import { router, type Href } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type PageScreenProps = PropsWithChildren<{
  title: string;
  fallback: Href; // where Back goes when the page was opened directly (no history)
  right?: ReactNode; // e.g. "Mark all read" on Notifications
  background?: ImageSource | number; // full-screen pattern behind the page (Notifications' APP BG)
}>;

// A page outside the tabs (Fridge Feed, View more, account forms): back arrow and title, then the content in the
// centred 480px column. Content scrolls itself.
export function PageScreen({ title, fallback, right, background, children }: PageScreenProps) {
  const theme = useTheme();

  return (
    <ThemedView style={styles.fill}>
      {background ? (
        <Image source={background} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
      ) : null}
      <SafeAreaView edges={['top', 'bottom']} style={styles.fill}>
        <View style={styles.column}>
          <View style={styles.titleRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
              hitSlop={8}
              style={styles.back}>
              <Feather name="arrow-left" size={24} color={theme.text} />
            </Pressable>
            <ThemedText type="title" style={styles.title}>
              {title}
            </ThemedText>
            {right ? <View style={styles.right}>{right}</View> : null}
          </View>
          {children}
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
  },
  back: {
    width: 44,
    height: 44,
    justifyContent: 'center',
  },
  title: {
    flexShrink: 1,
  },
  right: {
    marginLeft: 'auto',
  },
});
