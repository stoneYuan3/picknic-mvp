import { useEffect, useState } from 'react';

import { getPhotoUri } from '@/lib/local-db';

// Displayable URI for a photo saved on the device (draft photos), or null while loading / when there's none
export function useStoredPhoto(ref: string | null): string | null {
  const [loaded, setLoaded] = useState<{ ref: string; uri: string | null } | null>(null);

  useEffect(() => {
    if (!ref) return;
    let cancelled = false;
    getPhotoUri(ref).then((uri) => {
      if (!cancelled) setLoaded({ ref, uri });
    });
    return () => {
      cancelled = true;
    };
  }, [ref]);

  return ref && loaded?.ref === ref ? loaded.uri : null;
}
