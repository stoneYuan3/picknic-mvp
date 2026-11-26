import { useEffect, useState } from 'react';

import { getKV, setKV } from '@/lib/local-db';
import { lookupOff, type OffLookup } from '@/lib/off/api';

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // re-ask OFF after a week
const cacheKey = (barcode: string) => `off:${barcode}`;

type SummaryState = { result: OffLookup | null; loading: boolean };

// Open Food Facts data for one barcode. A recent saved answer is used without a request (OFF allows only
// 15 product reads per minute per IP); otherwise it asks OFF and falls back to an older saved answer.
export function useOffSummary(barcode: string | null) {
  const [state, setState] = useState<SummaryState>({ result: null, loading: !!barcode });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!barcode) return;
    let cancelled = false;
    (async () => {
      const cached = await getKV<OffLookup>(cacheKey(barcode));
      const fresh = cached && 'fetchedAt' in cached && Date.now() - cached.fetchedAt < MAX_AGE_MS;
      if (cached && fresh) {
        if (!cancelled) setState({ result: cached, loading: false });
        return;
      }
      const result = await lookupOff(barcode);
      if (result.status === 'found' || result.status === 'not_found') await setKV(cacheKey(barcode), result);
      if (cancelled) return;
      // Offline or rate-limited: an older answer beats an error
      setState({ result: result.status === 'offline' || result.status === 'rate_limited' ? (cached ?? result) : result, loading: false });
    })();
    return () => {
      cancelled = true;
    };
  }, [barcode, attempt]);

  function reload() {
    setState((prev) => ({ ...prev, loading: true }));
    setAttempt((n) => n + 1);
  }

  return { ...state, reload };
}
