import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Label on the left, value on the right, a teal rule between rows (food type and donation pages)
export function DetailRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, !last && { borderBottomWidth: 1.5, borderBottomColor: theme.primary }]}>
      <ThemedText style={styles.label}>{label}</ThemedText>
      <ThemedText style={styles.value}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.four,
    paddingVertical: Spacing.three,
    marginHorizontal: Spacing.two,
  },
  label: {
    fontSize: 18,
    lineHeight: 26,
    flexShrink: 0,
    maxWidth: '40%',
  },
  value: {
    flex: 1,
    fontSize: 18,
    lineHeight: 26,
    textAlign: 'right',
  },
});
