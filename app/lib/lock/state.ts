/** Pure lock rules (no React, no native modules). */

export type LockMode = "none" | "biometric" | "pin";
/** Minutes in the background before the lock returns. 0 = immediately. */
export type LockAfter = 0 | 1 | 5;

export const LOCK_AFTER_OPTIONS: readonly LockAfter[] = [0, 1, 5];
export const MAX_PIN_ATTEMPTS = 5;
export const COOLDOWN_MS = 30_000;
export const PIN_MIN_LENGTH = 4;
export const PIN_MAX_LENGTH = 6;

export function toLockAfter(minutes: number | null | undefined): LockAfter {
  return minutes === 1 || minutes === 5 ? minutes : 0;
}

/** Should coming back to the foreground show the lock screen? */
export function shouldLockOnResume(input: {
  mode: LockMode;
  lockAfter: LockAfter;
  backgroundedAt: number | null;
  now: number;
}): boolean {
  if (input.mode === "none") return false;
  // We never saw the app go to the background: stay as we are (a cold start locks separately).
  if (input.backgroundedAt === null) return false;
  if (input.lockAfter === 0) return true;
  return input.now - input.backgroundedAt >= input.lockAfter * 60_000;
}

export interface AttemptState {
  /** Wrong PINs since the last success or cooldown. */
  failures: number;
  /** epoch ms; 0 = no cooldown. */
  lockedUntil: number;
}

export const FRESH_ATTEMPTS: AttemptState = { failures: 0, lockedUntil: 0 };

export function cooldownRemainingMs(state: AttemptState, now: number): number {
  return Math.max(0, state.lockedUntil - now);
}

export function attemptsLeft(state: AttemptState): number {
  return Math.max(0, MAX_PIN_ATTEMPTS - state.failures);
}

/** 5th wrong PIN starts a 30 second cooldown and resets the counter. */
export function recordFailure(state: AttemptState, now: number): AttemptState {
  const failures = state.failures + 1;
  if (failures >= MAX_PIN_ATTEMPTS) return { failures: 0, lockedUntil: now + COOLDOWN_MS };
  return { failures, lockedUntil: state.lockedUntil };
}

export function recordSuccess(): AttemptState {
  return FRESH_ATTEMPTS;
}

export function parseAttempts(raw: string | null): AttemptState {
  if (!raw) return FRESH_ATTEMPTS;
  try {
    const v = JSON.parse(raw) as Partial<AttemptState>;
    const failures = Number(v.failures);
    const lockedUntil = Number(v.lockedUntil);
    if (!Number.isFinite(failures) || !Number.isFinite(lockedUntil)) return FRESH_ATTEMPTS;
    return { failures: Math.max(0, Math.floor(failures)), lockedUntil: Math.max(0, lockedUntil) };
  } catch {
    return FRESH_ATTEMPTS;
  }
}

export function isValidPin(pin: string): boolean {
  return /^\d+$/.test(pin) && pin.length >= PIN_MIN_LENGTH && pin.length <= PIN_MAX_LENGTH;
}

/** Whether the lock should gate the app: a mode is chosen and this device can honour it. */
export function lockEnabled(input: {
  mode: LockMode;
  hasPin: boolean | null;
  biometricAvailable: boolean | null;
}): boolean {
  if (input.mode === "none") return false;
  // null = still checking: stay locked rather than flash content.
  if (input.mode === "pin") return input.hasPin !== false;
  return input.biometricAvailable !== false || input.hasPin === true;
}
