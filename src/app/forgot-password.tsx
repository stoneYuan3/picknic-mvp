import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { AuthScreen } from '@/components/auth/auth-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { MIN_PASSWORD_LENGTH, passwordError } from '@/lib/account-rules';
import { authErrorMessage } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;

type FieldErrors = Partial<Record<'email' | 'code' | 'password' | 'confirm', string>>;

// Forgotten password, by emailed code (a link would open in the browser, not the installed app):
// 1. email -> resetPasswordForEmail; 2. code + new password -> verifyOtp(recovery) then updateUser, in one go,
// because verifying signs the user in and the root guard moves them into the app straight away.
// Needs the Supabase "Reset Password" email template to include {{ .Token }} (see CLAUDE.md).
export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [stage, setStage] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const normalizedEmail = email.trim().toLowerCase();

  async function sendCode() {
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setFieldErrors({ email: 'Enter a valid email address.' });
      return;
    }
    setFieldErrors({});
    setError(null);
    setBusy(true);
    const { error: sendError } = await supabase.auth.resetPasswordForEmail(normalizedEmail);
    setBusy(false);
    if (sendError) {
      setError(authErrorMessage(sendError));
      return;
    }
    // Supabase doesn't say whether the account exists, and neither do we
    setNotice(`If an account exists for ${normalizedEmail}, we've sent a ${CODE_LENGTH}-digit code.`);
    setCooldown(RESEND_COOLDOWN_SECONDS);
    setStage('reset');
  }

  async function reset() {
    const errors: FieldErrors = {};
    if (code.length !== CODE_LENGTH) errors.code = `Enter the ${CODE_LENGTH}-digit code from the email.`;
    const problem = passwordError(password);
    if (problem) errors.password = problem;
    if (confirm !== password) errors.confirm = 'Passwords don’t match.';
    setFieldErrors(errors);
    setError(null);
    if (Object.keys(errors).length > 0) return;

    setBusy(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({ email: normalizedEmail, token: code, type: 'recovery' });
    if (verifyError) {
      setBusy(false);
      setError(authErrorMessage(verifyError));
      return;
    }
    // Signed in now; this screen may already be unmounting as the guard moves to the app, so set the password
    // in the same handler
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) setError(authErrorMessage(updateError));
  }

  if (stage === 'email') {
    return (
      <AuthScreen title="Reset Password" bubble="No worries! We’ll email you a code to reset it." error={error}>
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={fieldErrors.email}
          placeholder="you@university.ca"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          onSubmitEditing={sendCode}
        />
        <Button title="Send code" loading={busy} onPress={sendCode} />
        <ThemedText type="small" themeColor="textSecondary">
          Remembered it?{' '}
          <Link href="/sign-in">
            <ThemedText type="smallBold" themeColor="primaryText">
              Log in
            </ThemedText>
          </Link>
        </ThemedText>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="Reset Password" bubble="Check your email for the code, then pick a new password." error={error}>
      {notice ? (
        <ThemedText type="small" themeColor="textSecondary">
          {notice}
        </ThemedText>
      ) : null}
      <TextField
        label="Code"
        value={code}
        onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, CODE_LENGTH))}
        error={fieldErrors.code}
        placeholder="123456"
        keyboardType="number-pad"
        maxLength={CODE_LENGTH}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        autoFocus
      />
      <TextField
        label="New password"
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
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
        onSubmitEditing={reset}
      />
      <Button title="Reset password" loading={busy} onPress={reset} />
      <Button
        title={cooldown > 0 ? `Send a new code in ${cooldown}s` : 'Send a new code'}
        variant="secondary"
        disabled={cooldown > 0 || busy}
        onPress={sendCode}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Can&apos;t find it? Check your spam folder.{' '}
        <ThemedText
          type="smallBold"
          themeColor="primaryText"
          accessibilityRole="button"
          onPress={() => {
            setStage('email');
            setError(null);
            setNotice(null);
            setFieldErrors({});
          }}>
          Use a different email
        </ThemedText>
      </ThemedText>
    </AuthScreen>
  );
}
