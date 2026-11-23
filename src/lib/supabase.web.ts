import { createClient } from '@supabase/supabase-js';

import { AUTH_STORAGE_KEY } from '@/lib/auth-storage';

const isBrowser = typeof window !== 'undefined'; // no window while expo export pre-renders index.html

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  {
    auth: {
      storageKey: AUTH_STORAGE_KEY,
      persistSession: isBrowser,
      autoRefreshToken: isBrowser,
      detectSessionInUrl: false,
    },
  },
);
