/**
 * System dialogs (notification permission, biometric prompt) move the app to the background for a
 * moment. Wrap them so that does not count as "left the app" for the lock timer.
 */
let depth = 0;
let releasedAt = 0;
const GRACE_MS = 1000;

export async function suspendLock<T>(fn: () => Promise<T>): Promise<T> {
  depth += 1;
  try {
    return await fn();
  } finally {
    depth -= 1;
    releasedAt = Date.now();
  }
}

export function lockSuspended(now: number = Date.now()): boolean {
  return depth > 0 || now - releasedAt < GRACE_MS;
}
