import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { processQueue } from '@/lib/donations/upload-queue';
import { requestPersistentStorage } from '@/lib/local-db';
import { syncOffData } from '@/lib/off/sync';

// Logged-in background work: upload queued donations and refresh the offline OFF data.
// Runs on app open and whenever the app comes back online / to the foreground (no Background Sync on iOS).
export function BackgroundSync() {
  useEffect(() => {
    const run = () => {
      void processQueue();
      void syncOffData();
    };

    void requestPersistentStorage();
    run();

    if (Platform.OS === 'web') {
      window.addEventListener('online', run);
      return () => window.removeEventListener('online', run);
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => subscription.remove();
  }, []);

  return null;
}
