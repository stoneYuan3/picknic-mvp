import { isAuthRetryableFetchError, type AuthError } from '@supabase/supabase-js';

const OFFLINE = "No connection. Try again when you're online.";

// Friendly text for the auth errors students are likely to hit; anything else shows the server message
export function authErrorMessage(error: AuthError): string {
  if (isAuthRetryableFetchError(error)) return OFFLINE;

  switch (error.code) {
    case 'otp_expired':
      return 'Signing in took too long. Please try again.';
    case 'over_request_rate_limit':
      return 'Too many attempts. Please wait a minute and try again.';
    default:
      return error.message;
  }
}

// Error codes returned by the Edge Function student-sign-in ('network' when it couldn't be reached)
export function signInErrorMessage(code: string | undefined): string {
  switch (code) {
    case 'network':
      return OFFLINE;
    case 'email_union_mismatch':
      return 'That email doesn’t belong to the student union you picked.';
    case 'invalid_input':
      return 'Please check your name, student union and email.';
    default:
      return 'Something went wrong. Please try again.';
  }
}
