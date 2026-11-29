import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { campusToday } from '@/lib/campus-date';
import { getKV, setKV } from '@/lib/local-db';
import { fetchTodayVote, type TodayVote } from '@/lib/votes';
import { useAuth } from '@/provider/auth-provider';

const cacheKey = (userId: string) => `todayVote:${userId}`; // per user, for shared phones

// Today's vote for the signed-in user: the saved copy first (works offline), then the server. A copy from an
// earlier campus day doesn't count. Reloads on focus; setVoted updates it right after a successful vote.
export function useTodayVote() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [vote, setVote] = useState<TodayVote | null>(null);
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      const keep = (value: TodayVote | null | undefined) => {
        if (!cancelled) setVote(value && value.date === campusToday() ? value : null);
      };

      getKV<TodayVote | null>(cacheKey(userId)).then(keep);
      fetchTodayVote(userId).then(async (fresh) => {
        if (fresh === undefined) return; // offline: keep the saved copy
        await setKV(cacheKey(userId), fresh);
        keep(fresh);
      });

      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- `attempt` re-runs the load (e.g. at campus midnight)
    }, [userId, attempt]),
  );

  const setVoted = useCallback(
    (foodTypeId: string) => {
      const next = { date: campusToday(), foodTypeId };
      setVote(next);
      if (userId) void setKV(cacheKey(userId), next);
    },
    [userId],
  );

  const refresh = useCallback(() => setAttempt((n) => n + 1), []);

  return { vote, setVoted, refresh };
}
