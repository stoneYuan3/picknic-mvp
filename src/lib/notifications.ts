// Notifications page items, derived from existing data (no inbox table yet): "Your pick was stocked!" for each of the
// user's votes that a donation cleared, and "Daily votes have reset!" for each campus day since they joined. Read
// state lives on the device. Planned: a notifications table (also used for push) replaces this module's fetch.
import { addDays, campusToday, msUntilCampusMidnight } from '@/lib/campus-date';
import { getKV, setKV } from '@/lib/local-db';
import { supabase } from '@/lib/supabase';
import { HISTORY_DAYS } from '@/lib/votes';

export type NotificationKind = 'stocked' | 'reset';

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  at: string; // ISO time it happened
  day: string; // campus day (YYYY-MM-DD) it belongs to
  foodTypeName?: string; // stocked only
};

const DAY_MS = 24 * 3600 * 1000;

const campusDayOf = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Vancouver',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

type ClearedVote = { id: string; cleared_at: string; food_type: { name: string } | null };

// Newest first, for the last HISTORY_DAYS campus days. undefined = couldn't load (offline/error).
export async function fetchNotifications(userId: string, joinedAt: string | undefined): Promise<AppNotification[] | undefined> {
  const today = campusToday();
  const since = addDays(today, -(HISTORY_DAYS - 1));

  const { data, error } = await supabase
    .from('votes')
    .select('id, cleared_at, food_type:food_type_id (name)')
    .eq('user_id', userId)
    .not('cleared_at', 'is', null)
    .gte('voted_on', since);
  if (error || !data) return undefined;

  const stocked: AppNotification[] = (data as unknown as ClearedVote[]).map((row) => ({
    id: `stocked:${row.id}`,
    kind: 'stocked',
    at: row.cleared_at,
    day: campusDayOf.format(new Date(row.cleared_at)),
    foodTypeName: row.food_type?.name ?? 'Your pick',
  }));

  // One reset per campus day, at that day's campus midnight (off by an hour on daylight-saving change days)
  const joinedDay = joinedAt ? campusDayOf.format(new Date(joinedAt)) : since;
  const firstDay = joinedDay > since ? joinedDay : since;
  const todayMidnight = Date.now() - (DAY_MS - msUntilCampusMidnight());
  const resets: AppNotification[] = [];
  for (let i = 0, day = today; day >= firstDay; i++, day = addDays(today, -i)) {
    resets.push({ id: `reset:${day}`, kind: 'reset', at: new Date(todayMidnight - i * DAY_MS).toISOString(), day });
  }

  return [...stocked, ...resets].sort((a, b) => b.at.localeCompare(a.at));
}

// Read state, per user on this device: everything up to allBefore, plus single items opened since
export type ReadState = { allBefore: string | null; ids: string[] };

const readKey = (userId: string) => `notificationsRead:${userId}`;

export async function loadReadState(userId: string): Promise<ReadState> {
  return (await getKV<ReadState>(readKey(userId))) ?? { allBefore: null, ids: [] };
}

export async function saveReadState(userId: string, state: ReadState): Promise<void> {
  await setKV(readKey(userId), state);
}

export function isUnread(item: AppNotification, read: ReadState): boolean {
  return (!read.allBefore || item.at > read.allBefore) && !read.ids.includes(item.id);
}

// "just now", "12 m ago", "2h ago", "3d ago" (as in Notification.png)
export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
