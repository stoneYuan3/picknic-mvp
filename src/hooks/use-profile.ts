import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { isNetworkError, type ErrorLike } from '@/lib/errors';
import { getKV, setKV } from '@/lib/local-db';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/provider/auth-provider';

const cacheKey = (userId: string) => `profile:${userId}`; // per user, for shared phones

type Profile = { nickname: string };

// The signed-in user's own profile row: the saved copy first (shows offline), then the server. Reloads on focus,
// so Profile picks up a nickname just changed on the nickname page.
export function useProfile() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [profile, setProfile] = useState<Profile | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      getKV<Profile>(cacheKey(userId)).then((cached) => {
        if (!cancelled && cached) setProfile(cached);
      });
      supabase
        .from('profiles')
        .select('nickname')
        .eq('id', userId)
        .maybeSingle()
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

  // Saves a new nickname (already validated). Returns an error message to show, or null on success.
  const updateNickname = useCallback(
    async (nickname: string): Promise<string | null> => {
      if (!userId) return 'You’re signed out. Log in again.';
      const { error } = await supabase.from('profiles').update({ nickname }).eq('id', userId);
      if (error) {
        return isNetworkError(error as ErrorLike)
          ? "No connection. Try again when you're online."
          : 'Couldn’t save your nickname. Please try again.';
      }
      const next = { nickname };
      setProfile(next);
      await setKV(cacheKey(userId), next);
      return null;
    },
    [userId],
  );

  return { profile, updateNickname };
}
