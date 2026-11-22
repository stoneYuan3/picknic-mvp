import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type CatalogStateProps = {
  loading: boolean;
  error: string | null;
  empty: boolean;
  onRetry: () => void;
};

// Loading / error / empty placeholder shared by the Vote and Donate lists; renders nothing when there's data
export function CatalogState({ loading, error, empty, onRetry }: CatalogStateProps) {
  const theme = useTheme();

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={styles.container}>
        <ThemedText themeColor="textSecondary" style={styles.text}>
          {error}
        </ThemedText>
        <Button title="Try again" variant="secondary" onPress={onRetry} />
      </View>
    );
  }
  if (empty) {
    return (
      <View style={styles.container}>
        <ThemedText themeColor="textSecondary" style={styles.text}>
          No food types in this category yet.
        </ThemedText>
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.five,
  },
  text: {
    textAlign: 'center',
  },
});
