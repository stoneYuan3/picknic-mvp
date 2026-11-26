import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { enablePush, markPushAsked, PushError, refreshPush, shouldAskForPush } from '@/lib/push';
import { useAuth } from '@/provider/auth-provider';

// Shown on the home (Vote) tab the first time a user lands there on this device. Browsers only show their
// permission prompt from a tap, so this card's "Turn on" button is what asks. Profile has the switch to change it later.
export function NotificationPrompt() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [visible, setVisible] = useState(() => (userId ? shouldAskForPush(userId) : false));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already allowed on this device: make sure the server has it for the signed-in user
  useEffect(() => {
    void refreshPush();
  }, [userId]);

  if (!userId) return null;

  function close() {
    if (userId) markPushAsked(userId);
    setVisible(false);
  }

  async function turnOn() {
    setError(null);
    setBusy(true);
    try {
      await enablePush(); // false if the user tapped "Don't allow"; either way we don't ask again
      close();
    } catch (e) {
      setError(e instanceof PushError ? e.message : 'Couldn’t turn on alerts. You can try again in Profile.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <PromptCard busy={busy} error={error} onTurnOn={turnOn} onDismiss={close} />
    </Modal>
  );
}

function PromptCard({
  busy,
  error,
  onTurnOn,
  onDismiss,
}: {
  busy: boolean;
  error: string | null;
  onTurnOn: () => void;
  onDismiss: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.backdrop}>
      <View
        style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}
        accessibilityRole="alert">
        <ThemedText type="subtitle">Get notified when food is donated</ThemedText>
        <ThemedText themeColor="textSecondary">
          We’ll send you a notification whenever someone donates an item to the fridge. You can turn this off
          anytime in Profile.
        </ThemedText>
        {error ? (
          <ThemedText type="small" themeColor="danger">
            {error}
          </ThemedText>
        ) : null}
        <View style={styles.actions}>
          <Button title="Turn on" loading={busy} onPress={onTurnOn} />
          <Button title="Not now" variant="secondary" disabled={busy} onPress={onDismiss} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.four,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  card: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 400,
    gap: Spacing.three,
    padding: Spacing.four,
    borderRadius: 16,
    borderWidth: 1,
  },
  actions: {
    gap: Spacing.two,
  },
});
