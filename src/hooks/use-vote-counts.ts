import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getKV, setKV } from '@/lib/local-db';
import { fetchVoteCounts } from '@/lib/votes';

const CACHE_KEY = 'voteCounts';

// Vote counts per food type id: the saved copy first (works offline), then the server. Reloads on focus.
export function useVoteCounts(): Record<string, number> {
  const [counts, setCounts] = useState<Record<string, number>>({});

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getKV<Record<string, number>>(CACHE_KEY).then((cached) => {
        if (!cancelled && cached) setCounts(cached);
      });
      fetchVoteCounts().then(async (fresh) => {
        if (cancelled || !fresh) return; // offline: keep the saved copy
        await setKV(CACHE_KEY, fresh);
        setCounts(fresh);
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  return counts;
}
