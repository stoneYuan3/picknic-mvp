import { useEffect, useState } from 'react';

import type { QueueItem } from '@/lib/donations/types';
import { subscribeQueue } from '@/lib/donations/upload-queue';
import { listQueue } from '@/lib/local-db';

// Queued donations ("Pending upload"), kept in sync with the upload queue
export function useUploadQueue() {
  const [items, setItems] = useState<QueueItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      listQueue().then((next) => {
        if (!cancelled) setItems(next);
      });
    };
    refresh();
    const unsubscribe = subscribeQueue(refresh);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  return items;
}
