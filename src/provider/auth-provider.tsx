import type { Session } from '@supabase/supabase-js';
import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import { readStoredSession } from '@/lib/auth-storage';
import { supabase } from '@/lib/supabase';

type AuthState = {
  session: Session | null;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  // Start from the session saved on the device, so the app opens instantly and offline at the fridge
  // instead of waiting ~30 s for supabase-js to give up refreshing an expired token
  const [session, setSession] = useState<Session | null>(readStoredSession);

  useEffect(() => {
    // INITIAL_SESSION, then SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED, ...
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      // Offline with an expired access token the refresh fails and INITIAL_SESSION is null, but the session
      // stays in storage: keep using it. The auto-refresh ticker renews it once the phone is back online.
      if (event === 'INITIAL_SESSION' && !newSession) {
        setSession(readStoredSession());
        return;
      }
      setSession(newSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  return <AuthContext value={{ session }}>{children}</AuthContext>;
}

export function useAuth() {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
