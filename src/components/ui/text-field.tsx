import { StyleSheet, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TextFieldProps = TextInputProps & {
  label: string;
  error?: string;
};

type Palette = (typeof Colors)['light'];

// The input box shared by every field (draft-2 Item Details mockup): a white pill with a thin border and a teal
// edge along the bottom, red when the field is invalid. TextField and the date fields use it.
export function fieldBox(theme: Palette, invalid?: boolean): ViewStyle {
  const edge = invalid ? theme.danger : theme.primary;
  return {
    minHeight: 52,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: invalid ? theme.danger : theme.line,
    backgroundColor: theme.surface,
    boxShadow: `0 3px 0 ${edge}, 0 4px 10px rgba(0, 0, 0, 0.06)`,
  };
}

export function TextField({ label, error, style, ...inputProps }: TextFieldProps) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <ThemedText themeColor="fieldLabel" style={styles.label}>
        {label}
      </ThemedText>
      <TextInput
        placeholderTextColor={theme.textSecondary}
        style={[fieldBox(theme, !!error), styles.input, { color: theme.text }, style]}
        {...inputProps}
      />
      {error ? (
        <ThemedText type="small" themeColor="danger">
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  // Shared with FormField so every form label reads alike
  label: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  input: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two + Spacing.one,
    fontFamily: BrandFonts.regular,
    fontSize: 16,
  },
});
