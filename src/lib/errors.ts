import { Platform } from 'react-native';

// Shape shared by Supabase's PostgREST, Storage and Auth errors (only the fields the app reads)
export type ErrorLike = { message?: string; code?: string; hint?: string; status?: number; statusCode?: string | number };

function isOffline(): boolean {
  return Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;
}

// The request never reached the server (offline, timeout), as opposed to the server rejecting it
export function isNetworkError(error: ErrorLike): boolean {
  return isOffline() || (!error.code && /fetch|network|timed? ?out|abort/i.test(error.message ?? ''));
}
