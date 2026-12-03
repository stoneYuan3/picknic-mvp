import { FunctionsHttpError } from '@supabase/supabase-js';

import { authErrorMessage, signInErrorMessage } from '@/lib/auth-errors';
import { supabase } from '@/lib/supabase';

export type StudentSignIn = { firstName: string; lastName: string; unionId: string; email: string };

// Passwordless sign-up and sign-in in one: the Edge Function student-sign-in checks the union and email, creates
// or finds the account and returns a one-time token, which becomes the session here (onAuthStateChange then moves
// the app past the sign-up screen). Returns an error message to show, or null on success. Needs internet.
export async function studentSignIn(input: StudentSignIn): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke<{ token_hash: string }>('student-sign-in', { body: input });
  if (error) {
    const code =
      error instanceof FunctionsHttpError
        ? ((await error.context.json().catch(() => null)) as { error?: string } | null)?.error
        : 'network';
    return signInErrorMessage(code);
  }
  if (!data?.token_hash) return signInErrorMessage(undefined);

  const { error: verifyError } = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' });
  return verifyError ? authErrorMessage(verifyError) : null;
}
