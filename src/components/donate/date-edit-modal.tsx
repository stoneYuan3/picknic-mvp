import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ExpiryDateField } from '@/components/donate/expiry-date-field';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { isBeforeCampusToday } from '@/lib/campus-date';

type DateEditModalProps = {
  value: string | null; // YYYY-MM-DD
  onSave: (date: string) => void;
  onClose: () => void;
};

// Review page "Best before → Edit": a small card with the date field. Mounted only while open.
export function DateEditModal({ value, onSave, onClose }: DateEditModalProps) {
  const theme = useTheme();
  const [date, setDate] = useState<string | null>(value);
  const past = !!date && isBeforeCampusToday(date);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        {/* Taps on the card itself mustn't close it */}
        <Pressable style={[styles.card, { backgroundColor: theme.background }]} onPress={() => {}}>
          <ThemedText style={styles.title}>Best-before date</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Use the best-before or expiry date printed on the package.
          </ThemedText>
          <ExpiryDateField value={date} invalid={past} onChange={setDate} />
          {past ? (
            <ThemedText type="small" themeColor="danger">
              This date has passed. Use today or later.
            </ThemedText>
          ) : null}
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button title="Cancel" variant="secondary" onPress={onClose} />
            </View>
            <View style={styles.action}>
              <Button
                title="Save"
                disabled={!date || past || date === value}
                onPress={() => {
                  if (date) onSave(date);
                  onClose();
                }}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  title: {
    fontFamily: BrandFonts.bold,
    fontSize: 22,
    lineHeight: 30,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.three,
    marginTop: Spacing.one,
  },
  action: {
    flex: 1,
  },
});
