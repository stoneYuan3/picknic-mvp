import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { PageScreen } from '@/components/page-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useProfile } from '@/hooks/use-profile';
import { MAX_NICKNAME_LENGTH, nicknameError } from '@/lib/account-rules';

// Change nickname (from Profile). The nickname is what everyone sees on donations ("<nickname> has donated …").
export default function ChangeNicknameScreen() {
  const { profile, updateNickname } = useProfile();
  const [draft, setDraft] = useState<string | null>(null); // null until edited: shows the current nickname
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const current = profile?.nickname ?? '';
  const value = draft ?? current;
  const unchanged = value.trim() === current;

  async function save() {
    const problem = nicknameError(value);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setSaving(true);
    const failure = await updateNickname(value.trim());
    setSaving(false);
    if (failure) setError(failure);
    else router.back();
  }

  return (
    <PageScreen title="Change Nickname" fallback="/profile">
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <TextField
            label="Nickname"
            value={value}
            onChangeText={(text) => {
              setDraft(text);
              setError(null);
            }}
            error={error ?? undefined}
            placeholder="What should we call you?"
            autoComplete="nickname"
            maxLength={MAX_NICKNAME_LENGTH}
            onSubmitEditing={save}
          />
          <ThemedText type="small" themeColor="textSecondary">
            This is shown to everyone when you donate.
          </ThemedText>
          <Button title="Save" loading={saving} disabled={unchanged || !profile} onPress={save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </PageScreen>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  form: {
    gap: Spacing.three,
    paddingBottom: Spacing.five,
  },
});
