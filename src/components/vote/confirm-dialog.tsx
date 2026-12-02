import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: ReactNode; // text, may contain nested <ThemedText> for bold parts
  note?: string; // orange line under the message, e.g. "(2 votes remaining after this)"
  confirmLabel?: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

// Centred card over a dimmed screen with Cancel / Confirm (new-vote-ui/Item detail page-1.png)
export function ConfirmDialog({
  visible,
  title,
  message,
  note,
  confirmLabel = 'Confirm',
  busy,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const theme = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={busy ? undefined : onCancel} accessibilityLabel="Close">
        {/* Taps on the card itself mustn't close it */}
        <Pressable style={[styles.card, { backgroundColor: theme.background }]} onPress={() => {}}>
          <ThemedText style={styles.title}>{title}</ThemedText>
          <ThemedText style={styles.message}>{message}</ThemedText>
          {note ? <ThemedText style={[styles.note, { color: theme.accentOrange }]}>{note}</ThemedText> : null}
          {error ? (
            <ThemedText type="small" themeColor="danger">
              {error}
            </ThemedText>
          ) : null}
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button title="Cancel" variant="secondary" disabled={busy} onPress={onCancel} />
            </View>
            <View style={styles.action}>
              <Button title={confirmLabel} loading={busy} onPress={onConfirm} />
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
    textAlign: 'center',
  },
  message: {
    fontSize: 17,
    lineHeight: 26,
  },
  note: {
    fontFamily: BrandFonts.semiBold,
    fontSize: 18,
    lineHeight: 26,
    textAlign: 'center',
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
