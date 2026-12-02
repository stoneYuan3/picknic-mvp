import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getKV, setKV } from '@/lib/local-db';
import {
  fetchNotifications,
  isUnread,
  loadReadState,
  saveReadState,
  type AppNotification,
  type ReadState,
} from '@/lib/notifications';
import { useAuth } from '@/provider/auth-provider';

const cacheKey = (userId: string) => `notifications:${userId}`; // per user, for shared phones

type NotificationsState = {
  items: AppNotification[];
  loading: boolean; // nothing to show yet (no saved copy, server not answered)
  offline: boolean; // the server couldn't be reached; showing the saved copy, if any
};

// The signed-in user's notifications (Notifications page, Home bell dot): the saved copy first, so it shows offline,
// then the server. Reloads whenever the screen comes into focus. Read state is kept on this device.
export function useNotifications() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const joinedAt = session?.user.created_at;
  const [state, setState] = useState<NotificationsState>({ items: [], loading: true, offline: false });
  const [read, setRead] = useState<ReadState>({ allBefore: null, ids: [] });
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      let settled = false; // the server has answered; a slower saved copy mustn't overwrite it

      loadReadState(userId).then((value) => {
        if (!cancelled) setRead(value);
      });
      getKV<AppNotification[]>(cacheKey(userId)).then((cached) => {
        if (!cancelled && !settled && cached) setState({ items: cached, loading: false, offline: false });
      });

      fetchNotifications(userId, joinedAt).then(async (fresh) => {
        if (cancelled) return;
        settled = true;
        if (fresh === undefined) {
          setState((prev) => ({ ...prev, loading: false, offline: true }));
          return;
        }
        setState({ items: fresh, loading: false, offline: false });
        await setKV(cacheKey(userId), fresh);
      });

      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- `attempt` re-runs the load (Retry)
    }, [userId, joinedAt, attempt]),
  );

  const updateRead = useCallback(
    (next: ReadState) => {
      setRead(next);
      if (userId) void saveReadState(userId, next);
    },
    [userId],
  );

  const markRead = useCallback(
    (id: string) => {
      if (!read.ids.includes(id)) updateRead({ ...read, ids: [...read.ids, id] });
    },
    [read, updateRead],
  );

  const markAllRead = useCallback(() => updateRead({ allBefore: new Date().toISOString(), ids: [] }), [updateRead]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  const unread = new Set(state.items.filter((item) => isUnread(item, read)).map((item) => item.id));

  return { ...state, unread, unreadCount: unread.size, reload, markRead, markAllRead };
}
