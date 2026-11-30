import { isAuthRetryableFetchError, type AuthError } from '@supabase/supabase-js';

// Friendly text for the auth errors donors are likely to hit; anything else (including the
// sign-up hook's "Please sign up with your university email address.") shows the server message
export function authErrorMessage(error: AuthError): string {
  if (isAuthRetryableFetchError(error)) {
    return "No connection. Try again when you're online.";
  }

  switch (error.code) {
    case 'invalid_credentials':
      return 'Email or password is incorrect.';
    case 'otp_expired':
      return 'That code is wrong or has expired. Check the latest email or send a new code.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'weak_password':
      return 'Please choose a stronger password.';
    case 'same_password':
      return 'Your new password must be different from the current one.';
    case 'email_address_invalid':
      return 'Please enter a valid email address.';
    default:
      return error.message;
  }
}
