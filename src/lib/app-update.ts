// Native: there is no service worker; store builds update through the stores (or EAS Update, post-MVP).
// Same API as app-update.web.ts so callers don't branch.

export type AppUpdateState = {
  ready: boolean;
  applyRequest: number;
  applying: boolean;
};

export function registerServiceWorker(): void {}

export function applyUpdate(): void {}

export function useAppUpdate() {
  return { ready: false, applyRequest: 0, applying: false, apply: applyUpdate };
}
