import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { isNetworkError, type ErrorLike } from '@/lib/errors';
import { getKV, setKV } from '@/lib/local-db';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/provider/auth-provider';

const cacheKey = (userId: string) => `profile:${userId}`; // per user, for shared phones

type Profile = { first_name: string; last_name: string | null };

// The signed-in user's own profile row: the saved copy first (shows offline), then the server. Reloads on focus,
// so Profile picks up a name just changed on the Change Name page. The last name is private (other users can only
// read first names), so it's read through the my_profile() RPC, which returns the caller's own row only
// (migration 20261209120000_private_profile_names.sql).
export function useProfile() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [profile, setProfile] = useState<Profile | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      getKV<Profile>(cacheKey(userId)).then((cached) => {
        // Copies saved before names replaced the nickname have no first_name: wait for the server
        if (!cancelled && cached?.first_name) setProfile(cached);
      });
      supabase
        .rpc('my_profile')
        .select('first_name, last_name')
        .maybeSingle<Profile>()
        .then(async ({ data }) => {
          if (cancelled || !data) return; // offline: keep the saved copy
          await setKV(cacheKey(userId), data);
          setProfile(data);
        });
      return () => {
        cancelled = true;
      };
    }, [userId]),
  );

  // Saves new names (already validated). Returns an error message to show, or null on success.
  const updateName = useCallback(
    async (firstName: string, lastName: string): Promise<string | null> => {
      if (!userId) return 'You’re signed out. Sign up again to continue.';
      const next = { first_name: firstName, last_name: lastName };
      const { error } = await supabase.from('profiles').update(next).eq('id', userId);
      if (error) {
        return isNetworkError(error as ErrorLike)
          ? "No connection. Try again when you're online."
          : 'Couldn’t save your name. Please try again.';
      }
      setProfile(next);
      await setKV(cacheKey(userId), next);
      return null;
    },
    [userId],
  );

  return { profile, updateName };
}
