import { Link, Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { AuthScreen } from '@/components/auth/auth-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { authErrorMessage } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';

const CODE_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  // An email was just sent by sign-up or sign-in, so start with the cooldown running
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  if (!email) return <Redirect href="/sign-up" />;

  async function verify(token: string) {
    if (token.length !== CODE_LENGTH || !email) {
      setError(`Enter the ${CODE_LENGTH}-digit code from the email.`);
      return;
    }

    setError(null);
    setNotice(null);
    setVerifying(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
    setVerifying(false);
    if (verifyError) setError(authErrorMessage(verifyError));
    // On success the root Stack.Protected guard switches to the app
  }

  function handleCodeChange(text: string) {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (digits.length === CODE_LENGTH) verify(digits);
  }

  async function handleResend() {
    if (!email) return;
    setError(null);
    setNotice(null);
    setResending(true);
    const { error: resendError } = await supabase.auth.resend({ type: 'signup', email });
    setResending(false);

    if (resendError) {
      setError(authErrorMessage(resendError));
      return;
    }
    setNotice('A new code is on its way.');
    setCooldown(RESEND_COOLDOWN_SECONDS);
  }

  return (
    <AuthScreen
      title="Check your email"
      bubble="Almost there! Enter the code we emailed you."
      subtitle={`We sent a ${CODE_LENGTH}-digit code to ${email}`}
      error={error}>
      <TextField
        label="Confirmation code"
        value={code}
        onChangeText={handleCodeChange}
        placeholder="123456"
        keyboardType="number-pad"
        maxLength={CODE_LENGTH}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        autoFocus
      />
      <Button title="Confirm" loading={verifying} onPress={() => verify(code)} />
      <Button
        title={cooldown > 0 ? `Send a new code in ${cooldown}s` : 'Send a new code'}
        variant="secondary"
        loading={resending}
        disabled={cooldown > 0}
        onPress={handleResend}
      />

      {notice ? (
        <ThemedText type="small" themeColor="textSecondary">
          {notice}
        </ThemedText>
      ) : null}

      <ThemedText type="small" themeColor="textSecondary">
        Can&apos;t find it? Check your spam folder.{' '}
        <Link href="/sign-up">
          <ThemedText type="smallBold" themeColor="primaryText">
            Wrong email? Start over
          </ThemedText>
        </Link>
      </ThemedText>
    </AuthScreen>
  );
}
