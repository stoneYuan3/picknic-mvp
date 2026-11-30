import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getKV, setKV } from '@/lib/local-db';
import { fetchVoteCounts } from '@/lib/votes';

const CACHE_KEY = 'voteCounts';

// Vote counts per food type id: the saved copy first (works offline), then the server. Reloads on focus.
// `loaded` turns true once either has answered (a failed fetch counts too, so an offline phone settles), letting
// screens tell "no votes" apart from "not known yet".
export function useVoteCounts(): { counts: Record<string, number>; loaded: boolean } {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getKV<Record<string, number>>(CACHE_KEY).then((cached) => {
        if (cancelled || !cached) return;
        setCounts(cached);
        setLoaded(true);
      });
      fetchVoteCounts().then(async (fresh) => {
        if (cancelled) return;
        if (fresh) {
          await setKV(CACHE_KEY, fresh);
          setCounts(fresh);
        }
        setLoaded(true); // offline: keep the saved copy (or none)
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  return { counts, loaded };
}
