import { useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useStudySession } from '@/hooks/use-study-session';
import { useTheme } from '@/hooks/use-theme';
import { endSession, flushStudy, setDeviceLetter, startSession, STUDY_MODE } from '@/lib/study';

// The tester holds the phone, so ending a session asks first
function confirmEnd(label: string, end: () => void) {
  const message = `End session ${label}? Its events will be uploaded.`;
  if (Platform.OS === 'web') {
    if (window.confirm(message)) end();
    return;
  }
  Alert.alert('End session?', message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'End session', onPress: end },
  ]);
}

// Profile, test builds only (EXPO_PUBLIC_STUDY_MODE=1): start and end a user-test session (src/lib/study.ts).
// Sessions are numbered per phone (A-01, A-02…); the phone's letter is set once, before its first session.
export function StudySessionCard() {
  const theme = useTheme();
  const study = useStudySession();
  const [letter, setLetter] = useState('');
  const [failed, setFailed] = useState(false);

  if (!STUDY_MODE || !study.loaded) return null;

  async function end() {
    setFailed(!(await endSession()));
  }

  async function retry() {
    setFailed(!(await flushStudy()));
  }

  const status = study.active
    ? `● Recording ${study.active.label} · ${study.active.eventCount} events`
    : study.device
      ? `This phone is ${study.device}. Next session: ${study.nextLabel}`
      : 'Give this phone a letter (A, B, C…) before its first session.';

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: study.active ? theme.danger : theme.line }]}>
      <ThemedText type="smallBold">User test</ThemedText>
      <ThemedText type="small" themeColor={study.active ? 'danger' : 'textSecondary'}>
        {status}
      </ThemedText>

      {!study.device ? (
        <>
          <TextField
            label="Phone letter"
            value={letter}
            onChangeText={(text) => setLetter(text.replace(/[^a-z]/gi, '').toUpperCase())}
            maxLength={1}
            autoCapitalize="characters"
          />
          <Button title="Save letter" disabled={!letter} onPress={() => setDeviceLetter(letter)} />
        </>
      ) : study.active ? (
        <Button title="End session" variant="secondary" onPress={() => confirmEnd(study.active!.label, end)} />
      ) : (
        <Button title="Start a test session" onPress={startSession} />
      )}

      {!study.active && study.waiting > 0 ? (
        <View style={styles.waiting}>
          <ThemedText type="small" themeColor={failed ? 'danger' : 'textSecondary'} style={styles.waitingText}>
            {study.uploading
              ? `Uploading ${study.waiting} events…`
              : `${study.waiting} events waiting to upload${failed && study.lastError ? `. Upload failed: ${study.lastError}` : ''}`}
          </ThemedText>
          <Button title="Retry" variant="secondary" loading={study.uploading} onPress={retry} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 12,
    borderWidth: 1,
  },
  waiting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  waitingText: {
    flex: 1,
  },
});
