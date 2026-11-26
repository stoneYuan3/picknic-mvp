// Native: donation alerts aren't wired up yet. Post-MVP they'll use expo-notifications with Expo push tokens,
// stored in push_subscriptions with platform 'expo'. Same API as push.web.ts so callers don't branch.

export type PushSupport = 'supported' | 'unsupported';
export type PushPermission = 'default' | 'granted' | 'denied';

export class PushError extends Error {}

export function pushSupport(): PushSupport {
  return 'unsupported';
}

export function pushPermission(): PushPermission {
  return 'default';
}

export async function isPushEnabled(): Promise<boolean> {
  return false;
}

export async function enablePush(): Promise<boolean> {
  return false;
}

export async function disablePush(): Promise<void> {}

export async function refreshPush(): Promise<void> {}

export function shouldAskForPush(_userId: string): boolean {
  return false;
}

export function markPushAsked(_userId: string): void {}
