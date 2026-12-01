import * as ScreenCapture from "expo-screen-capture";
import { useEffect } from "react";
import { Platform } from "react-native";

/** Android FLAG_SECURE while the lock screen shows: hides the app in the recents switcher. */
export function useSecureScreen(active: boolean): void {
  useEffect(() => {
    if (!active || Platform.OS !== "android") return;
    ScreenCapture.preventScreenCaptureAsync("lock").catch(() => {});
    return () => {
      ScreenCapture.allowScreenCaptureAsync("lock").catch(() => {});
    };
  }, [active]);
}
