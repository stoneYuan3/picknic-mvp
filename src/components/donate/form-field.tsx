import type { PropsWithChildren, ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BrandFonts, Spacing } from '@/constants/theme';

type FormFieldProps = PropsWithChildren<{
  label: string;
  required?: boolean;
  badge?: ReactNode;
  helper?: string;
  error?: string;
  onLayout?: (event: LayoutChangeEvent) => void; // lets the form scroll to the first invalid field
}>;

// Label + optional badge/helper + control + error line, used for every donate-form field
export function FormField({ label, required, badge, helper, error, onLayout, children }: FormFieldProps) {
  return (
    <View style={styles.field} onLayout={onLayout}>
      <View style={styles.labelRow}>
        <ThemedText themeColor="textSecondary" style={styles.label}>
          {label}
          {required ? <ThemedText themeColor="danger"> *</ThemedText> : null}
        </ThemedText>
        {badge}
      </View>
      {helper ? (
        <ThemedText type="small" themeColor="textSecondary">
          {helper}
        </ThemedText>
      ) : null}
      {children}
      {error ? (
        <ThemedText type="small" themeColor="danger" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  // Same label style as TextField, so every form field reads alike
  label: {
    fontFamily: BrandFonts.medium,
    fontSize: 16,
    lineHeight: 22,
  },
});
