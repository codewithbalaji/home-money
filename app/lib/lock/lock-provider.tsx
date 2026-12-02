import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, BackHandler, View } from "react-native";
import { useAuth } from "../auth/auth-provider";
import { authenticate, biometricAvailable } from "./biometric";
import { LockScreen } from "./lock-screen";
import { hasPin, loadAttempts, saveAttempts, verifyPin } from "./pin";
import {
  type AttemptState,
  FRESH_ATTEMPTS,
  type LockAfter,
  type LockMode,
  lockEnabled,
  recordFailure,
  recordSuccess,
  shouldLockOnResume,
  toLockAfter,
} from "./state";
import { lockSuspended } from "./suspend";

export type PinResult = "ok" | "wrong" | "cooldown";

interface LockApi {
  mode: LockMode;
  lockAfter: LockAfter;
  locked: boolean;
  hasPin: boolean | null;
  biometric: boolean | null;
  attempts: AttemptState;
  tryPin: (pin: string) => Promise<PinResult>;
  tryBiometric: () => Promise<boolean>;
  /** Re-read whether a PIN is stored / biometrics are enrolled (after settings changes). */
  refresh: () => Promise<void>;
}

export const LockContext = createContext<LockApi | null>(null);

export function useLock(): LockApi {
  const v = useContext(LockContext);
  if (!v) throw new Error("useLock must be used inside LockProvider");
  return v;
}

/**
 * Locks the app at launch and after it has been in the background longer than `lock_after_minutes`.
 * Children stay mounted underneath (navigation state survives); the lock screen covers them and is
 * the only thing reachable (Android back is swallowed, content is hidden from accessibility).
 */
export function LockProvider({ children }: { children: ReactNode }) {
  const { context, route } = useAuth();
  const prefs = context?.preferences ?? null;
  const mode: LockMode = route === "(tabs)" && prefs ? prefs.app_lock : "none";
  const lockAfter = toLockAfter(prefs?.lock_after_minutes);

  const [pinSet, setPinSet] = useState<boolean | null>(null);
  const [bio, setBio] = useState<boolean | null>(null);
  const [attempts, setAttempts] = useState<AttemptState>(FRESH_ATTEMPTS);
  const [unlocked, setUnlocked] = useState(false);
  const backgroundedAt = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    const [p, b, a] = await Promise.all([hasPin(), biometricAvailable(), loadAttempts()]);
    setPinSet(p);
    setBio(b);
    setAttempts(a);
  }, []);

  useEffect(() => {
    refresh().catch(() => {
      setPinSet(false);
      setBio(false);
    });
  }, [refresh]);

  const settings = useRef({ mode, lockAfter });
  settings.current = { mode, lockAfter };

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        if (!lockSuspended()) backgroundedAt.current = Date.now();
      } else if (state === "active") {
        const { mode: m, lockAfter: la } = settings.current;
        if (
          shouldLockOnResume({
            mode: m,
            lockAfter: la,
            backgroundedAt: backgroundedAt.current,
            now: Date.now(),
          })
        ) {
          setUnlocked(false);
        }
        backgroundedAt.current = null;
      }
    });
    return () => sub.remove();
  }, []);

  const enabled = lockEnabled({ mode, hasPin: pinSet, biometricAvailable: bio });
  const locked = enabled && !unlocked;

  useEffect(() => {
    if (!locked) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => sub.remove();
  }, [locked]);

  const tryPin = useCallback(async (pin: string): Promise<PinResult> => {
    const now = Date.now();
    const current = await loadAttempts();
    if (current.lockedUntil > now) {
      setAttempts(current);
      return "cooldown";
    }
    if (await verifyPin(pin)) {
      const next = recordSuccess();
      await saveAttempts(next);
      setAttempts(next);
      setUnlocked(true);
      return "ok";
    }
    const next = recordFailure(current, now);
    await saveAttempts(next);
    setAttempts(next);
    return next.lockedUntil > now ? "cooldown" : "wrong";
  }, []);

  const tryBiometric = useCallback(async () => {
    if (await authenticate()) {
      setUnlocked(true);
      return true;
    }
    return false;
  }, []);

  const value = useMemo<LockApi>(
    () => ({
      mode,
      lockAfter,
      locked,
      hasPin: pinSet,
      biometric: bio,
      attempts,
      tryPin,
      tryBiometric,
      refresh,
    }),
    [mode, lockAfter, locked, pinSet, bio, attempts, tryPin, tryBiometric, refresh],
  );

  return (
    <LockContext.Provider value={value}>
      <View
        className="flex-1"
        importantForAccessibility={locked ? "no-hide-descendants" : "auto"}
        accessibilityElementsHidden={locked}
      >
        {children}
      </View>
      {locked ? <LockScreen /> : null}
    </LockContext.Provider>
  );
}
