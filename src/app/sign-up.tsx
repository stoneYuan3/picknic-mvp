import { Link, router } from 'expo-router';
import { useState } from 'react';

import { AuthScreen } from '@/components/auth/auth-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { MAX_NICKNAME_LENGTH, MIN_PASSWORD_LENGTH, nicknameError, passwordError } from '@/lib/account-rules';
import { authErrorMessage } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldErrors = Partial<Record<'nickname' | 'email' | 'password', string>>;

function validate(nickname: string, email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  const nicknameProblem = nicknameError(nickname);
  if (nicknameProblem) errors.nickname = nicknameProblem;
  if (!EMAIL_PATTERN.test(email)) errors.email = 'Enter a valid email address.';
  const passwordProblem = passwordError(password);
  if (passwordProblem) errors.password = passwordProblem;
  return errors;
}

export default function SignUpScreen() {
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSignUp() {
    const trimmedNickname = nickname.trim();
    const normalizedEmail = email.trim().toLowerCase();

    const errors = validate(trimmedNickname, normalizedEmail, password);
    setFieldErrors(errors);
    setError(null);
    if (Object.keys(errors).length > 0) return;

    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: { data: { nickname: trimmedNickname } },
    });
    setLoading(false);

    if (signUpError) {
      setError(authErrorMessage(signUpError));
      return;
    }
    // Supabase hides existing accounts by returning a user with no identities
    if (data.user?.identities?.length === 0) {
      setError('You already have an account. Log in instead.');
      return;
    }

    router.push({ pathname: '/verify', params: { email: normalizedEmail } });
  }

  return (
    <AuthScreen title="Sign Up" bubble="Hi! Sign up with your student email to vote and donate." error={error}>
      <TextField
        label="Nickname"
        value={nickname}
        onChangeText={setNickname}
        error={fieldErrors.nickname}
        placeholder="What should we call you?"
        autoComplete="nickname"
        maxLength={MAX_NICKNAME_LENGTH}
      />
      <TextField
        label="University email"
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        placeholder="you@university.ca"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={handleSignUp}
      />
      <Button title="Create account" loading={loading} onPress={handleSignUp} />

      <ThemedText type="small" themeColor="textSecondary">
        Already have an account?{' '}
        <Link href="/sign-in">
          <ThemedText type="smallBold" themeColor="primaryText">
            Log in
          </ThemedText>
        </Link>
      </ThemedText>
    </AuthScreen>
  );
}
