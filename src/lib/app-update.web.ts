// PWA updates (#doc/claude-plans/pwa-updates.md). The service worker (dist/sw.js from scripts/pwa/generate-sw.mjs)
// keeps a new version waiting (skipWaiting: false) until the app applies it, so a switch never lands mid-form.
// We check for a new sw.js on every open and resume (an installed PWA resumes far more often than it starts), and
// ask the root layout to apply an update that is ready within GRACE_MS of the app coming to the foreground, or that
// is already waiting then. One found later waits for the Update bar or the next resume. Applying it reloads the page;
// the session, drafts and queues live in local storage and are never touched.
// Applying always ends in a reload: when the waiting worker activates, on controllerchange, or after APPLY_TIMEOUT_MS,
// whichever comes first; with no waiting worker left (it activated by itself, or a newer one replaced it) it reloads
// at once. Android Chrome doesn't always deliver controllerchange to an installed PWA, which left the Update bar stuck.
import { useSyncExternalStore } from 'react';

const CHECK_THROTTLE_MS = 60_000;
const GRACE_MS = 10_000;
const APPLY_TIMEOUT_MS = 4_000;

export type AppUpdateState = {
  ready: boolean; // a new version is installed and waiting
  applyRequest: number; // goes up at each moment the update may apply by itself (see the header)
  applying: boolean; // applyUpdate() ran and the page is about to reload
};

let registration: ServiceWorkerRegistration | null = null;
let started = false;
let applying = false; // set by applyUpdate(); the first install also fires controllerchange (clientsClaim)
let reloaded = false;
let lastCheck = 0;
let foregroundAt = Date.now();
let state: AppUpdateState = { ready: false, applyRequest: 0, applying: false };
const listeners = new Set<() => void>();

function setState(next: Partial<AppUpdateState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function markReady() {
  if (state.ready) return;
  const inGrace = Date.now() - foregroundAt <= GRACE_MS;
  setState({ ready: true, applyRequest: state.applyRequest + (inGrace ? 1 : 0) });
}

// A worker that is installed while another one controls the page is an update (the very first install has no controller)
function watchInstalling(worker: ServiceWorker | null) {
  worker?.addEventListener('statechange', () => {
    if (worker.state === 'installed' && navigator.serviceWorker.controller) markReady();
  });
}

// Once, whichever of applyUpdate()'s paths gets there first
function reload() {
  if (reloaded) return;
  reloaded = true;
  window.location.reload();
}

function checkForUpdate() {
  const reg = registration;
  if (!reg || Date.now() - lastCheck < CHECK_THROTTLE_MS) return;
  lastCheck = Date.now();
  reg
    .update()
    .then(() => {
      // The version that was waiting activated by itself (or was replaced and nothing new is coming): drop the bar
      if (state.ready && !applying && !reg.waiting && !reg.installing) setState({ ready: false });
    })
    .catch(() => undefined); // offline is normal at the fridge
}

function onVisibilityChange() {
  if (document.visibilityState !== 'visible') return;
  foregroundAt = Date.now();
  if (state.ready) setState({ applyRequest: state.applyRequest + 1 });
  else checkForUpdate();
}

// Production web builds only: sw.js doesn't exist in development
export function registerServiceWorker(): void {
  if (started || __DEV__ || !('serviceWorker' in navigator)) return;
  started = true;
  lastCheck = Date.now(); // registering already makes the browser check sw.js

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (applying) reload();
  });
  document.addEventListener('visibilitychange', onVisibilityChange);

  navigator.serviceWorker
    .register('/sw.js')
    .then((reg) => {
      registration = reg;
      if (reg.waiting && navigator.serviceWorker.controller) markReady();
      watchInstalling(reg.installing);
      reg.addEventListener('updatefound', () => watchInstalling(reg.installing));
    })
    .catch(() => undefined);
}

// Switch to the waiting version and reload into it (see the header for why there are several paths)
export function applyUpdate(): void {
  if (applying) return;
  applying = true;
  setState({ applying: true });

  const waiting = registration?.waiting;
  if (!waiting) {
    reload(); // nothing left to activate: the active worker already serves the newest version
    return;
  }
  waiting.addEventListener('statechange', () => {
    if (waiting.state === 'activated') reload();
  });
  waiting.postMessage({ type: 'SKIP_WAITING' });
  setTimeout(reload, APPLY_TIMEOUT_MS);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): AppUpdateState {
  return state;
}

export function useAppUpdate() {
  const { ready, applyRequest, applying } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return { ready, applyRequest, applying, apply: applyUpdate };
}
