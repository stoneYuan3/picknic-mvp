import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { flushStudy, loadStudy, track } from '@/lib/study';

// User-test tracking (src/lib/study.ts): loads the session state, records when the app goes to the background and
// back (time away is left out of active_s), and retries uploading ended sessions on open, foreground and back online
export function StudySync() {
  useEffect(() => {
    void loadStudy().then(() => flushStudy());

    if (Platform.OS === 'web') {
      const onVisibility = () => {
        if (document.visibilityState === 'hidden') track('app_background');
        else {
          track('app_foreground');
          void flushStudy();
        }
      };
      const onOnline = () => void flushStudy();
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('online', onOnline);
      return () => {
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('online', onOnline);
      };
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') track('app_background');
      if (state === 'active') {
        track('app_foreground');
        void flushStudy();
      }
    });
    return () => subscription.remove();
  }, []);

  return null;
}
