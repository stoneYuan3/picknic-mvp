import type { Session } from '@supabase/supabase-js';

// The key supabase-js uses by default (sb-<project-ref>-auth-token). Passed to createClient explicitly so
// readStoredSession always reads the same entry, and existing logins carry over.
export const AUTH_STORAGE_KEY = `sb-${new URL(process.env.EXPO_PUBLIC_SUPABASE_URL!).hostname.split('.')[0]}-auth-token`;

// The session saved on the device, read without the network. supabase-js keeps it when a token refresh fails
// offline and deletes it on a real sign-out, so a stored session means the user is still signed in.
export function readStoredSession(): Session | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as Partial<Session> | null;
    if (!session?.access_token || !session.refresh_token || !session.user) return null;
    return session as Session;
  } catch {
    return null;
  }
}
