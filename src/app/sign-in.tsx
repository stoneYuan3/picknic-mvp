import { Link, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AuthScreen } from '@/components/auth/auth-screen';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { authErrorMessage } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSignIn() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError('Enter your email and password.');
      return;
    }

    setError(null);
    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (signInError?.code === 'email_not_confirmed') {
      // Account exists but was never confirmed: send a fresh code and finish on the verify screen
      await supabase.auth.resend({ type: 'signup', email: normalizedEmail });
      setLoading(false);
      router.push({ pathname: '/verify', params: { email: normalizedEmail } });
      return;
    }

    setLoading(false);
    if (signInError) setError(authErrorMessage(signInError));
    // On success the root Stack.Protected guard switches to the app
  }

  return (
    <AuthScreen title="Log In" bubble="Welcome back! Let’s see what’s in the fridge." error={error}>
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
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
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={handleSignIn}
      />
      <Link href={{ pathname: '/forgot-password', params: { email: email.trim().toLowerCase() } }} style={styles.forgot}>
        <ThemedText type="smallBold" themeColor="primaryText">
          Forgot password?
        </ThemedText>
      </Link>
      <Button title="Log in" loading={loading} onPress={handleSignIn} />

      <ThemedText type="small" themeColor="textSecondary">
        New here?{' '}
        <Link href="/sign-up">
          <ThemedText type="smallBold" themeColor="primaryText">
            Create an account
          </ThemedText>
        </Link>
      </ThemedText>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  forgot: {
    alignSelf: 'flex-end',
  },
});
