import { Feather } from '@react-native-vector-icons/feather';
import { usePathname } from 'expo-router';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type TextStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { track } from '@/lib/study';

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  variant?: 'primary' | 'secondary';
  loading?: boolean;
  icon?: ComponentProps<typeof Feather>['name']; // drawn before the title, e.g. "camera" for Take Photo
  labelStyle?: StyleProp<TextStyle>; // overrides the title's font, e.g. the vote modals' 18px regular
};

export function Button({
  title,
  variant = 'primary',
  loading = false,
  disabled,
  icon,
  labelStyle,
  onPress,
  ...props
}: ButtonProps) {
  const theme = useTheme();
  const pathname = usePathname();
  const isPrimary = variant === 'primary';
  const isDisabled = disabled || loading;
  const textColor = isPrimary ? theme.onPrimary : theme.text;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        isPrimary
          ? { backgroundColor: theme.primary }
          : { backgroundColor: theme.surface, borderColor: theme.primary, borderWidth: 1.5 },
        pressed && styles.pressed,
        isDisabled && styles.disabled,
      ]}
      {...props}
      onPress={(event) => {
        track('tap', { title, path: pathname }); // user-test tracking; no-op without a session (src/lib/study.ts)
        onPress?.(event);
      }}>
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={styles.content}>
          {icon ? <Feather name={icon} size={22} color={textColor} /> : null}
          <ThemedText type="smallBold" style={[styles.label, { color: textColor }, labelStyle]}>
            {title}
          </ThemedText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Teal fill with black bold text, as "Get Started" in the onboarding mockups; secondary is white with a teal
  // outline and black text (designer, 2026-12-08: applies to every outlined button)
  button: {
    minHeight: 52,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  label: {
    fontSize: 17,
    lineHeight: 22,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.5,
  },
});
