import { useEffect, useState } from 'react';

import { FEED_CACHE_KEY } from '@/hooks/use-fridge-feed';
import { fetchDonation, signPhotoUrls, type DonationDetail, type FeedItem } from '@/lib/donations/feed';
import { getKV, setKV } from '@/lib/local-db';

type DonationState = {
  donation: DonationDetail | null;
  photoUrls: Record<string, string>;
  status: 'loading' | 'ready' | 'not_found' | 'error';
  partial: boolean; // offline and never opened before: only the feed's summary (title, donor first name, first photo)
};

const cacheKey = (id: string) => `donation:${id}`;

// From the feed's saved copy, so a donation opened offline for the first time still shows something
function fromFeedItem(item: FeedItem): DonationDetail {
  return {
    id: item.id,
    item_name: item.item_name,
    donated_at: item.donated_at,
    expires_on: item.expires_on ?? '',
    barcode: null,
    firstName: item.firstName ?? null, // undefined on feed copies saved before names replaced the nickname
    food_type_name: null,
    photos: item.photo_path ? [{ kind: 'food', path: item.photo_path, sort_order: 0 }] : [],
    allergens: [],
    nutrition: null,
  };
}

// One donation for the detail page: saved copy first (works offline), then a fresh load
export function useDonation(id: string) {
  const [state, setState] = useState<DonationState>({ donation: null, photoUrls: {}, status: 'loading', partial: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let settled = false; // the network result (or its fallback) has been chosen; the early saved copy must not win
    const show = async (donation: DonationDetail, partial: boolean, early = false) => {
      const photoUrls = await signPhotoUrls(donation.photos.map((p) => p.path));
      if (!cancelled && !(early && settled)) setState({ donation, photoUrls, status: 'ready', partial });
    };

    getKV<DonationDetail>(cacheKey(id)).then((cached) => {
      if (!cancelled && cached) void show(cached, false, true);
    });

    fetchDonation(id).then(async (fresh) => {
      if (cancelled) return;
      settled = true;
      if (fresh) {
        await setKV(cacheKey(id), fresh);
        await show(fresh, false);
        return;
      }
      if (fresh === null) {
        setState((prev) => ({ ...prev, status: 'not_found' }));
        return;
      }
      // Couldn't load: saved copy, else the feed's summary, else an error
      const cached = await getKV<DonationDetail>(cacheKey(id));
      const feedItem = cached ? undefined : (await getKV<FeedItem[]>(FEED_CACHE_KEY))?.find((item) => item.id === id);
      if (cancelled) return;
      if (cached) await show(cached, false);
      else if (feedItem) await show(fromFeedItem(feedItem), true);
      else setState((prev) => ({ ...prev, status: 'error' }));
    });

    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  function reload() {
    setState((prev) => ({ ...prev, status: 'loading' }));
    setAttempt((n) => n + 1);
  }

  return { ...state, reload };
}
