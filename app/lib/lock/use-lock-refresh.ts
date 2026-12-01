import { useContext } from "react";
import { LockContext } from "./lock-provider";

/** Re-checks stored PIN / biometric availability. A no-op outside LockProvider (tests, previews). */
export function useLockRefresh(): () => Promise<void> {
  const ctx = useContext(LockContext);
  return ctx ? ctx.refresh : async () => {};
}
