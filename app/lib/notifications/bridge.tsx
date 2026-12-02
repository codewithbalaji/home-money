import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { type ReactNode, useEffect, useRef } from "react";
import { useAuth } from "../auth/auth-provider";
import { ensureChannels } from "./channels";
import { getPermissionState, registerDeviceForPush, requestPermission } from "./push";
import { routeForNotification } from "./routes";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/**
 * Mount inside the auth provider. Once the member is past onboarding (route "(tabs)") it asks for
 * permission one time, registers the push token on every launch, and routes notification taps.
 */
export function NotificationsBridge({ children }: { children: ReactNode }) {
  const { route } = useAuth();
  const router = useRouter();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (route !== "(tabs)") return;
    let cancelled = false;
    (async () => {
      try {
        await ensureChannels();
        // Ask only while undetermined (the system shows it once); denied stays denied.
        if ((await getPermissionState()) === "undetermined") await requestPermission();
        if (!cancelled) await registerDeviceForPush();
      } catch (e) {
        if (__DEV__) console.log("[push] registration failed", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [route]);

  useEffect(() => {
    if (route !== "(tabs)") return;
    const open = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const id = response.notification.request.identifier;
      if (handled.current === id) return;
      handled.current = id;
      const href = routeForNotification(response.notification.request.content.data);
      if (href) router.push(href);
    };
    // Cold start from a tap, then taps while running.
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [route, router]);

  return <>{children}</>;
}
