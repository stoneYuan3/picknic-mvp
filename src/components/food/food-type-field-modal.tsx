import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type FoodTypeFieldModalProps = Pick<TextInputProps, 'placeholder' | 'keyboardType' | 'inputMode' | 'maxLength'> & {
  title: string;
  label: string;
  value: string;
  sanitize?: (text: string) => string; // e.g. digits only for calories
  validate: (value: string) => string | undefined; // the error to show, if any
  onSave: (value: string) => void;
  onClose: () => void;
};

// Request Food Type review "Pack size / Calories → Edit": a small card with one text field, like the donation
// review's DateEditModal. Mounted only while open. Both fields are optional, so an empty value can be saved.
export function FoodTypeFieldModal({
  title,
  label,
  value,
  sanitize,
  validate,
  onSave,
  onClose,
  ...inputProps
}: FoodTypeFieldModalProps) {
  const theme = useTheme();
  const [text, setText] = useState(value);
  const error = validate(text);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        {/* Taps on the card itself mustn't close it */}
        <Pressable style={[styles.card, { backgroundColor: theme.background }]} onPress={() => {}}>
          <ThemedText style={styles.title}>{title}</ThemedText>
          <TextField
            label={label}
            value={text}
            onChangeText={(next) => setText(sanitize ? sanitize(next) : next)}
            error={error}
            autoFocus
            {...inputProps}
          />
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button title="Cancel" variant="secondary" onPress={onClose} />
            </View>
            <View style={styles.action}>
              <Button
                title="Save"
                disabled={!!error || text === value}
                onPress={() => {
                  onSave(text);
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
