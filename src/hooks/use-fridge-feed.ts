import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { fetchFeed, signPhotoUrls, type FeedItem } from '@/lib/donations/feed';
import { getKV, setKV } from '@/lib/local-db';

export const FEED_CACHE_KEY = 'feed';

type FeedState = {
  items: FeedItem[];
  photoUrls: Record<string, string>; // photo path -> URL (signed online; cache-only offline)
  loading: boolean;
  error: string | null;
  offline: boolean; // showing the saved copy because loading failed
};

// Fridge feed: the saved copy shows at once (works offline), then a fresh load replaces it.
// Reloads whenever the tab gains focus, so a donation that just uploaded appears.
export function useFridgeFeed() {
  const [state, setState] = useState<FeedState>({ items: [], photoUrls: {}, loading: true, error: null, offline: false });
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      let settled = false; // the network result (or its fallback) has been chosen; the early saved copy must not win
      const show = async (items: FeedItem[], offline: boolean, early = false) => {
        const photoUrls = await signPhotoUrls(items.map((i) => i.photo_path).filter((p): p is string => !!p));
        if (!cancelled && !(early && settled)) setState({ items, photoUrls, loading: false, error: null, offline });
      };

      getKV<FeedItem[]>(FEED_CACHE_KEY).then((cached) => {
        if (!cancelled && cached) void show(cached, false, true);
      });

      fetchFeed().then(async (fresh) => {
        if (cancelled) return;
        settled = true;
        if (fresh) {
          await setKV(FEED_CACHE_KEY, fresh);
          await show(fresh, false);
          return;
        }
        const cached = await getKV<FeedItem[]>(FEED_CACHE_KEY);
        if (cancelled) return;
        if (cached) await show(cached, true);
        else
          setState((prev) => ({
            ...prev,
            loading: false,
            error: "Couldn't load the feed. Check your connection and try again.",
          }));
      });

      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- `attempt` re-runs the load when Retry is pressed
    }, [attempt]),
  );

  function reload() {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    setAttempt((n) => n + 1);
  }

  return { ...state, reload };
}
