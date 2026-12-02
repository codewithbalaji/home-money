import {
  attemptsLeft,
  COOLDOWN_MS,
  cooldownRemainingMs,
  FRESH_ATTEMPTS,
  isValidPin,
  lockEnabled,
  MAX_PIN_ATTEMPTS,
  parseAttempts,
  recordFailure,
  recordSuccess,
  shouldLockOnResume,
  toLockAfter,
} from "../lib/lock/state";

describe("shouldLockOnResume", () => {
  const base = { mode: "pin" as const, lockAfter: 0 as const, backgroundedAt: 1_000, now: 1_001 };
  it("never locks when the lock is off", () => {
    expect(shouldLockOnResume({ ...base, mode: "none" })).toBe(false);
  });
  it("locks immediately when lockAfter is 0", () => {
    expect(shouldLockOnResume(base)).toBe(true);
  });
  it("waits for the timeout", () => {
    const at = 1_000_000;
    expect(
      shouldLockOnResume({ ...base, lockAfter: 1, backgroundedAt: at, now: at + 59_999 }),
    ).toBe(false);
    expect(
      shouldLockOnResume({ ...base, lockAfter: 1, backgroundedAt: at, now: at + 60_000 }),
    ).toBe(true);
    expect(
      shouldLockOnResume({ ...base, lockAfter: 5, backgroundedAt: at, now: at + 299_999 }),
    ).toBe(false);
    expect(
      shouldLockOnResume({ ...base, lockAfter: 5, backgroundedAt: at, now: at + 300_000 }),
    ).toBe(true);
  });
  it("does nothing when no background was recorded", () => {
    expect(shouldLockOnResume({ ...base, backgroundedAt: null })).toBe(false);
  });
});

describe("attempts and cooldown", () => {
  it("counts down remaining tries", () => {
    let s = FRESH_ATTEMPTS;
    expect(attemptsLeft(s)).toBe(MAX_PIN_ATTEMPTS);
    s = recordFailure(s, 0);
    expect(s).toEqual({ failures: 1, lockedUntil: 0 });
    expect(attemptsLeft(s)).toBe(4);
  });
  it("the 5th wrong PIN starts a 30 second cooldown and resets the counter", () => {
    let s = FRESH_ATTEMPTS;
    for (let i = 0; i < 4; i++) s = recordFailure(s, 1000);
    expect(cooldownRemainingMs(s, 1000)).toBe(0);
    s = recordFailure(s, 1000);
    expect(s).toEqual({ failures: 0, lockedUntil: 1000 + COOLDOWN_MS });
    expect(cooldownRemainingMs(s, 1000)).toBe(30_000);
    expect(cooldownRemainingMs(s, 1000 + 12_500)).toBe(17_500);
    expect(cooldownRemainingMs(s, 1000 + 30_000)).toBe(0);
    expect(cooldownRemainingMs(s, 99_999_999)).toBe(0);
  });
  it("success resets everything", () => {
    expect(recordSuccess()).toEqual(FRESH_ATTEMPTS);
  });
  it("parses stored attempts defensively", () => {
    expect(parseAttempts(null)).toEqual(FRESH_ATTEMPTS);
    expect(parseAttempts("not json")).toEqual(FRESH_ATTEMPTS);
    expect(parseAttempts('{"failures":"x"}')).toEqual(FRESH_ATTEMPTS);
    expect(parseAttempts('{"failures":2,"lockedUntil":500}')).toEqual({
      failures: 2,
      lockedUntil: 500,
    });
    expect(parseAttempts('{"failures":-3,"lockedUntil":-1}')).toEqual({
      failures: 0,
      lockedUntil: 0,
    });
  });
});

describe("pin validity and options", () => {
  it("accepts 4 to 6 digits only", () => {
    for (const ok of ["1234", "12345", "123456", "0000"]) expect(isValidPin(ok)).toBe(true);
    for (const bad of ["123", "1234567", "12a4", "", "12 34", "１２３４"])
      expect(isValidPin(bad)).toBe(false);
  });
  it("maps stored minutes to the allowed values", () => {
    expect([0, 1, 5, 3, null, undefined].map(toLockAfter)).toEqual([0, 1, 5, 0, 0, 0]);
  });
  it("lockEnabled needs a usable method on this device", () => {
    expect(lockEnabled({ mode: "none", hasPin: true, biometricAvailable: true })).toBe(false);
    expect(lockEnabled({ mode: "pin", hasPin: true, biometricAvailable: false })).toBe(true);
    expect(lockEnabled({ mode: "pin", hasPin: false, biometricAvailable: true })).toBe(false);
    expect(lockEnabled({ mode: "pin", hasPin: null, biometricAvailable: null })).toBe(true);
    expect(lockEnabled({ mode: "biometric", hasPin: false, biometricAvailable: true })).toBe(true);
    expect(lockEnabled({ mode: "biometric", hasPin: false, biometricAvailable: false })).toBe(
      false,
    );
    expect(lockEnabled({ mode: "biometric", hasPin: true, biometricAvailable: false })).toBe(true);
  });
});
