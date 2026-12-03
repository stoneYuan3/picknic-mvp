// User-test tracking (#doc/draft-2-1202/user-test-tracking.md). A facilitator starts a test session from Profile
// (test builds only); while it runs, track() records named donation-flow events on the phone, and ending the session
// uploads them through the upload_ux RPC (tables ux_events / ux_sessions, migrations 20261206120000_ux_events.sql
// and 20261207100000_ux_upload_rpc_hide_unphotographed.sql). Nothing is sent during a
// session, so the network stays out of the test; anything that couldn't upload waits on the phone and is retried
// by StudySync. Nothing is recorded without an active session. No typed text or photos: names, steps, ids, counts.
import { randomUUID } from 'expo-crypto';

import { isNetworkError, type ErrorLike } from '@/lib/errors';
import { getKV, setKV } from '@/lib/local-db';
import { supabase } from '@/lib/supabase';

// Shown on Profile only in test builds (EXPO_PUBLIC_STUDY_MODE=1)
export const STUDY_MODE = process.env.EXPO_PUBLIC_STUDY_MODE === '1';

const DEVICE_KEY = 'study:device'; // this phone's letter: A, B, C…
const COUNTER_KEY = 'study:counter'; // sessions started on this phone
const ACTIVE_KEY = 'study:active';
const QUEUE_KEY = 'study:queue';
const BATCH = 500;

type ActiveSession = {
  id: string;
  label: string; // e.g. "A-03"
  device: string;
  startedAt: string;
  attemptId: string | null;
  eventCount: number;
};

type EventRow = {
  id: string;
  session_id: string;
  session_label: string;
  attempt_id: string | null;
  name: string;
  props: Record<string, unknown>;
  client_at: string;
};

type SessionRow = {
  id: string;
  label: string;
  device: string;
  started_at: string;
  ended_at: string;
  event_count: number;
};

type Queue = { events: EventRow[]; sessions: SessionRow[] };

export type StudyState = {
  loaded: boolean;
  device: string | null;
  nextLabel: string | null; // what the next session will be called (null until the phone has a letter)
  active: ActiveSession | null;
  waiting: number; // events not uploaded yet
  uploading: boolean;
  lastError: string | null; // why the last upload failed, for the facilitator (null after a success)
};

// ---------- state (in memory, saved to local storage on every change) ----------
let device: string | null = null;
let counter = 0;
let active: ActiveSession | null = null;
let queue: Queue = { events: [], sessions: [] };
let loaded = false;
let loading: Promise<void> | null = null;
let uploading = false;
let lastError: string | null = null;
let state: StudyState = snapshot();
const listeners = new Set<() => void>();

const label = (letter: string, n: number) => `${letter}-${String(n).padStart(2, '0')}`;

function snapshot(): StudyState {
  return {
    loaded,
    device,
    nextLabel: device ? label(device, counter + 1) : null,
    active,
    waiting: queue.events.length,
    uploading,
    lastError,
  };
}

function changed() {
  state = snapshot();
  listeners.forEach((listener) => listener());
}

export function subscribeStudy(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getStudyState(): StudyState {
  return state;
}

// Writes run one after another, so quick events can't overwrite each other's saves
let writes: Promise<unknown> = Promise.resolve();
function save(...entries: [string, unknown][]) {
  writes = writes.then(() => Promise.all(entries.map(([key, value]) => setKV(key, value)))).catch(() => undefined);
}

export function loadStudy(): Promise<void> {
  loading ??= (async () => {
    device = (await getKV<string>(DEVICE_KEY)) ?? null;
    counter = (await getKV<number>(COUNTER_KEY)) ?? 0;
    active = (await getKV<ActiveSession | null>(ACTIVE_KEY)) ?? null;
    queue = (await getKV<Queue>(QUEUE_KEY)) ?? { events: [], sessions: [] };
    loaded = true;
    changed();
  })();
  return loading;
}

// ---------- facilitator controls ----------
export function setDeviceLetter(letter: string) {
  device = letter.trim().toUpperCase();
  save([DEVICE_KEY, device]);
  changed();
}

export function startSession() {
  if (!device || active) return;
  counter += 1;
  active = {
    id: randomUUID(),
    label: label(device, counter),
    device,
    startedAt: new Date().toISOString(),
    attemptId: null,
    eventCount: 0,
  };
  save([COUNTER_KEY, counter], [ACTIVE_KEY, active]);
  changed();
}

// Ends the session and uploads it. Returns false if something is still waiting (offline): StudySync retries.
export async function endSession(): Promise<boolean> {
  if (!active) return flushStudy();
  queue = {
    events: queue.events,
    sessions: [
      ...queue.sessions,
      {
        id: active.id,
        label: active.label,
        device: active.device,
        started_at: active.startedAt,
        ended_at: new Date().toISOString(),
        event_count: active.eventCount,
      },
    ],
  };
  active = null;
  save([ACTIVE_KEY, null], [QUEUE_KEY, queue]);
  changed();
  return flushStudy();
}

// ---------- recording ----------
export function track(name: string, props: Record<string, unknown> = {}) {
  if (!active) return;
  queue = {
    ...queue,
    events: [
      ...queue.events,
      {
        id: randomUUID(),
        session_id: active.id,
        session_label: active.label,
        attempt_id: active.attemptId,
        name,
        props,
        client_at: new Date().toISOString(),
      },
    ],
  };
  active = { ...active, eventCount: active.eventCount + 1 };
  save([ACTIVE_KEY, active], [QUEUE_KEY, queue]);
  changed();
}

// A donate attempt runs from tapping a food type to Share donation or leaving; its events share an attempt id
export function beginAttempt() {
  if (!active) return;
  active = { ...active, attemptId: randomUUID() };
  save([ACTIVE_KEY, active]);
}

export function endAttempt() {
  if (!active?.attemptId) return;
  active = { ...active, attemptId: null };
  save([ACTIVE_KEY, active]);
}

export function attemptOpen(): boolean {
  return !!active?.attemptId;
}

// ---------- upload ----------
// Never during a session. Rows that saved leave the queue; a retry of the same rows is ignored (ids are unique).
export async function flushStudy(): Promise<boolean> {
  await loadStudy();
  if (active || uploading) return queue.events.length + queue.sessions.length === 0;
  if (queue.events.length + queue.sessions.length === 0) return true;
  uploading = true;
  changed();
  try {
    while (queue.events.length > 0) {
      const batch = queue.events.slice(0, BATCH);
      const { error } = await supabase.rpc('upload_ux', { p_events: batch });
      if (error) return failed(error);
      const sent = new Set(batch.map((row) => row.id));
      queue = { ...queue, events: queue.events.filter((row) => !sent.has(row.id)) };
      save([QUEUE_KEY, queue]);
      changed();
    }
    if (queue.sessions.length > 0) {
      const { error } = await supabase.rpc('upload_ux', { p_sessions: queue.sessions });
      if (error) return failed(error);
      queue = { ...queue, sessions: [] };
      save([QUEUE_KEY, queue]);
    }
    lastError = null;
    return true;
  } catch (error) {
    return failed(error as ErrorLike);
  } finally {
    uploading = false;
    changed();
  }
}

// Keeps the reason for the facilitator: offline, or the server refused (e.g. a missing table grant, 42501)
function failed(error: ErrorLike): false {
  lastError = isNetworkError(error)
    ? 'No connection.'
    : `${error.message ?? 'The server refused the upload.'}${error.code ? ` (${error.code})` : ''}`;
  return false;
}
