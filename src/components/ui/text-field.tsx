import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TextFieldProps = TextInputProps & {
  label: string;
  error?: string;
};

export function TextField({ label, error, style, ...inputProps }: TextFieldProps) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <ThemedText style={styles.label} themeColor="textSecondary">
        {label}
      </ThemedText>
      <TextInput
        placeholderTextColor={theme.textSecondary}
        style={[
          styles.input,
          {
            color: theme.text,
            backgroundColor: theme.inputFill,
            borderColor: error ? theme.danger : theme.inputFill,
          },
          style,
        ]}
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

// Label above a pill-shaped light-teal field (onboard/2-sign-up-form.png)
const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  label: {
    fontFamily: BrandFonts.medium,
    fontSize: 16,
    lineHeight: 22,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 999,
    minHeight: 52,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two + Spacing.one,
    fontFamily: BrandFonts.regular,
    fontSize: 16,
  },
});
