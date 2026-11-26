import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Switch, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { disablePush, enablePush, isPushEnabled, pushPermission, pushSupport, PushError } from '@/lib/push';

// Profile: turn donation alerts on or off for this device at any time
export function NotificationSwitch() {
  const theme = useTheme();
  const supported = pushSupport() === 'supported';
  const [enabled, setEnabled] = useState(false);
  const [permission, setPermission] = useState(pushPermission);
  const [busy, setBusy] = useState(supported); // until the current state is known
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supported) return;
    let cancelled = false;
    isPushEnabled().then((on) => {
      if (cancelled) return;
      setEnabled(on);
      setBusy(false);
    });
    return () => {
      cancelled = true;
    };
  }, [supported]);

  if (Platform.OS !== 'web') return null; // native alerts come post-MVP

  async function toggle(next: boolean) {
    setError(null);
    setBusy(true);
    try {
      if (next) setEnabled(await enablePush());
      else {
        await disablePush();
        setEnabled(false);
      }
    } catch (e) {
      setEnabled(false);
      setError(e instanceof PushError ? e.message : 'Couldn’t change alerts. Please try again.');
    } finally {
      setPermission(pushPermission());
      setBusy(false);
    }
  }

  const helper = !supported
    ? 'Add PickNic to your Home Screen to get alerts.'
    : permission === 'denied'
      ? 'Notifications are blocked. Allow them for PickNic in your browser or phone settings.'
      : 'Get a notification whenever someone donates an item.';

  return (
    <View style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      <View style={styles.text}>
        <ThemedText type="smallBold">Donation alerts</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {helper}
        </ThemedText>
        {error ? (
          <ThemedText type="small" themeColor="danger">
            {error}
          </ThemedText>
        ) : null}
      </View>
      {busy ? <ActivityIndicator color={theme.primary} /> : null}
      <Switch
        accessibilityLabel="Donation alerts"
        value={enabled}
        disabled={!supported || permission === 'denied' || busy}
        onValueChange={toggle}
        trackColor={{ true: theme.primary, false: theme.line }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 12,
    borderWidth: 1,
  },
  text: {
    flex: 1,
    gap: Spacing.one,
  },
});
