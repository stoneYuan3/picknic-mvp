import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// "A new version is ready" bar over the top of the app, for updates that weren't applied by themselves
// (on a form, or found after the app had been open a while; src/lib/app-update.web.ts). Teal with black text,
// like the app's primary buttons; the Update pill is white with teal text, and shows a spinner until the reload.
export function UpdateBanner({ applying, onUpdate }: { applying: boolean; onUpdate: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + Spacing.two }]}>
      <View style={[styles.bar, { backgroundColor: theme.primary }]}>
        <ThemedText type="small" style={[styles.message, { color: theme.onPrimary }]}>
          A new version of Picknic is ready
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={applying ? 'Updating' : 'Update'}
          accessibilityState={{ busy: applying, disabled: applying }}
          disabled={applying}
          onPress={onUpdate}
          style={({ pressed }) => [styles.button, { backgroundColor: theme.surface }, pressed && styles.pressed]}>
          {applying ? (
            <ActivityIndicator size="small" color={theme.primaryText} />
          ) : (
            <ThemedText type="smallBold" style={{ color: theme.primaryText }}>
              Update
            </ThemedText>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    alignItems: 'center',
  },
  bar: {
    width: '100%',
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two,
    borderRadius: Spacing.three,
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
  },
  message: {
    flex: 1,
  },
  button: {
    minHeight: 36,
    minWidth: 84, // same width with the spinner
    paddingHorizontal: Spacing.three,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
