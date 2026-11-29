import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { BrandFonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

// Centred card over a dimmed screen with Cancel / Confirm (vote-confirm.png)
export function ConfirmDialog({
  visible,
  title,
  message,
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
  actions: {
    flexDirection: 'row',
    gap: Spacing.three,
    marginTop: Spacing.one,
  },
  action: {
    flex: 1,
  },
});
