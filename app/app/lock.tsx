import { Redirect } from "expo-router";
import { useLock } from "../lib/lock/lock-provider";

/**
 * The lock screen is normally an overlay rendered by LockProvider (so navigation state survives).
 * This route exists so `/lock` is a valid destination; it covers the app while locked and
 * returns to the app otherwise.
 */
export default function LockRoute() {
  const { locked } = useLock();
  if (!locked) return <Redirect href="/" />;
  return null;
}
