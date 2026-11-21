import { createClient } from '@supabase/supabase-js';

const isBrowser = typeof window !== 'undefined'; // app.json web.output is "server": no window while rendering on the server

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  { auth: { persistSession: isBrowser, autoRefreshToken: isBrowser, detectSessionInUrl: false } },
);