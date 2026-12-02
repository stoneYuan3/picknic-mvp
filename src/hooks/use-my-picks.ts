import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getKV, setKV } from '@/lib/local-db';
import { fetchMyPicks, type PickDay } from '@/lib/votes';
import { useAuth } from '@/provider/auth-provider';

const cacheKey = (userId: string) => `myPicks:${userId}`; // per user, for shared phones

type MyPicksState = {
  days: PickDay[];
  loading: boolean; // nothing to show yet (no saved copy, server not answered)
  offline: boolean; // the server couldn't be reached; showing the saved copy, if any
};

// The signed-in user's voting history (My Picks): the saved copy first, so it shows offline, then the server.
// Reloads whenever the page comes into focus.
export function useMyPicks() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [state, setState] = useState<MyPicksState>({ days: [], loading: true, offline: false });
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      let settled = false; // the server has answered; a slower saved copy mustn't overwrite it

      getKV<PickDay[]>(cacheKey(userId)).then((cached) => {
        if (!cancelled && !settled && cached) setState({ days: cached, loading: false, offline: false });
      });

      fetchMyPicks(userId).then(async (fresh) => {
        if (cancelled) return;
        settled = true;
        if (fresh === undefined) {
          setState((prev) => ({ ...prev, loading: false, offline: true }));
          return;
        }
        setState({ days: fresh, loading: false, offline: false });
        await setKV(cacheKey(userId), fresh);
      });

      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- `attempt` re-runs the load (Retry)
    }, [userId, attempt]),
  );

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { ...state, reload };
}
