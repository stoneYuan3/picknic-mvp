import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';

// "Pick what you need. Share what you can." (splash and Welcome)
export function Tagline() {
  return <ThemedText style={styles.tagline}>{'Pick what you need.\nShare what you can.'}</ThemedText>;
}

const styles = StyleSheet.create({
  tagline: {
    fontSize: 18,
    lineHeight: 28,
    textAlign: 'center',
  },
});
