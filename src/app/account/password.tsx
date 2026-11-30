import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { PageScreen } from '@/components/page-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { MIN_PASSWORD_LENGTH, passwordError } from '@/lib/account-rules';
import { authErrorMessage } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/provider/auth-provider';

type FieldErrors = Partial<Record<'current' | 'next' | 'confirm', string>>;

// Change password (from Profile). The current password is checked first, so someone holding an unlocked shared
// phone can't take over the account.
export default function ChangePasswordScreen() {
  const { session } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    const errors: FieldErrors = {};
    if (!current) errors.current = 'Enter your current password.';
    const problem = passwordError(next);
    if (problem) errors.next = problem;
    else if (next === current) errors.next = 'Your new password must be different from the current one.';
    if (confirm !== next) errors.confirm = 'Passwords don’t match.';
    setFieldErrors(errors);
    setError(null);
    if (Object.keys(errors).length > 0) return;

    const email = session?.user.email;
    if (!email) {
      setError('You’re signed out. Log in again.');
      return;
    }

    setSaving(true);
    const { error: checkError } = await supabase.auth.signInWithPassword({ email, password: current });
    if (checkError) {
      setSaving(false);
      if (checkError.code === 'invalid_credentials') setFieldErrors({ current: 'Current password is incorrect.' });
      else setError(authErrorMessage(checkError));
      return;
    }
    const { error: updateError } = await supabase.auth.updateUser({ password: next });
    setSaving(false);
    if (updateError) {
      setError(authErrorMessage(updateError));
      return;
    }
    router.dismissTo({ pathname: '/profile', params: { changed: 'password' } });
  }

  return (
    <PageScreen title="Change Password" fallback="/profile">
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          {error ? (
            <ThemedText type="small" themeColor="danger">
              {error}
            </ThemedText>
          ) : null}
          <TextField
            label="Current password"
            value={current}
            onChangeText={setCurrent}
            error={fieldErrors.current}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
          />
          <TextField
            label="New password"
            value={next}
            onChangeText={setNext}
            error={fieldErrors.next}
            placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
          />
          <TextField
            label="Confirm new password"
            value={confirm}
            onChangeText={setConfirm}
            error={fieldErrors.confirm}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            onSubmitEditing={save}
          />
          <Button title="Save" loading={saving} onPress={save} />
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
