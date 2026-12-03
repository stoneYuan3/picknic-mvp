import { useSyncExternalStore } from 'react';

import { getStudyState, subscribeStudy } from '@/lib/study';

// The user-test session (src/lib/study.ts): this phone's letter, the active session and what's waiting to upload
export function useStudySession() {
  return useSyncExternalStore(subscribeStudy, getStudyState, getStudyState);
}
