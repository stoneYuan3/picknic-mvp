import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { campusToday } from '@/lib/campus-date';
import { getKV, setKV } from '@/lib/local-db';
import { DAILY_VOTES, fetchTodayVote, type TodayVote } from '@/lib/votes';
import { useAuth } from '@/provider/auth-provider';

const cacheKey = (userId: string) => `todayVote:${userId}`; // per user, for shared phones

// Only today's copy in the current shape counts (copies from before 3 votes a day have foodTypeId instead)
function usable(value: TodayVote | null | undefined): TodayVote | null {
  return value && value.date === campusToday() && Array.isArray(value.foodTypeIds) ? value : null;
}

// Today's picks for the signed-in user: the saved copy first (works offline), then the server. A copy from an
// earlier campus day doesn't count. Reloads on focus; setVoted adds a pick right after a successful vote.
// picks: food type ids voted for today, oldest first; left: votes still available today.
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
        if (!cancelled) setVote(usable(value));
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
      const picks = usable(vote)?.foodTypeIds ?? [];
      const next = { date: campusToday(), foodTypeIds: picks.includes(foodTypeId) ? picks : [...picks, foodTypeId] };
      setVote(next);
      if (userId) void setKV(cacheKey(userId), next);
    },
    [userId, vote],
  );

  const refresh = useCallback(() => setAttempt((n) => n + 1), []);

  const picks = vote?.foodTypeIds ?? [];
  const left = Math.max(0, DAILY_VOTES - picks.length);

  return { picks, left, setVoted, refresh };
}
