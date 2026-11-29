import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Wordmark } from '@/components/brand/wordmark';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

type ScreenHeaderProps = {
  title?: string;
  subtitle?: string;
  right?: ReactNode; // e.g. the notification bell on Home
};

// PickNic wordmark (with an optional action on the right), then the screen title
export function ScreenHeader({ title, subtitle, right }: ScreenHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <Wordmark width={180} />
        {right}
      </View>
      {title ? <ThemedText type="title">{title}</ThemedText> : null}
      {subtitle ? <ThemedText style={styles.subtitle}>{subtitle}</ThemedText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
    gap: Spacing.one,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.three,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 23,
  },
});
