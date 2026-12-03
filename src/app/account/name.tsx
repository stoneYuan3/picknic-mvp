import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { PageScreen } from '@/components/page-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useProfile } from '@/hooks/use-profile';
import { MAX_NAME_LENGTH, nameError } from '@/lib/account-rules';

// Change first and last name (from Profile). The first name is what everyone sees on donations
// ("<first name> has donated …").
export default function ChangeNameScreen() {
  const { profile, updateName } = useProfile();
  // null until edited: shows the current name
  const [firstDraft, setFirstDraft] = useState<string | null>(null);
  const [lastDraft, setLastDraft] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ first?: string; last?: string; save?: string }>({});
  const [saving, setSaving] = useState(false);

  const currentFirst = profile?.first_name ?? '';
  const currentLast = profile?.last_name ?? '';
  const first = firstDraft ?? currentFirst;
  const last = lastDraft ?? currentLast;
  const unchanged = first.trim() === currentFirst && last.trim() === currentLast;

  async function save() {
    const problems = { first: nameError(first, 'first name'), last: nameError(last, 'last name') };
    if (problems.first || problems.last) {
      setErrors(problems);
      return;
    }
    setErrors({});
    setSaving(true);
    const failure = await updateName(first.trim(), last.trim());
    setSaving(false);
    if (failure) setErrors({ save: failure });
    else router.back();
  }

  return (
    <PageScreen title="Change Name" fallback="/profile">
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <TextField
            label="First name"
            value={first}
            onChangeText={(text) => {
              setFirstDraft(text);
              setErrors({});
            }}
            error={errors.first}
            autoComplete="given-name"
            textContentType="givenName"
            maxLength={MAX_NAME_LENGTH}
          />
          <TextField
            label="Last name"
            value={last}
            onChangeText={(text) => {
              setLastDraft(text);
              setErrors({});
            }}
            error={errors.last}
            autoComplete="family-name"
            textContentType="familyName"
            maxLength={MAX_NAME_LENGTH}
            onSubmitEditing={save}
          />
          <ThemedText type="small" themeColor="textSecondary">
            Your first name is shown to everyone when you donate.
          </ThemedText>
          {errors.save ? (
            <ThemedText type="small" themeColor="danger">
              {errors.save}
            </ThemedText>
          ) : null}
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
