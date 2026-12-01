import { registerPushToken, unregisterPushToken } from "@home-money/backend/api";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { suspendLock } from "../lock/suspend";
import { getSupabase } from "../supabase";
import { ensureChannels } from "./channels";

export type PushSupport =
  | { ok: true; projectId: string }
  | { ok: false; reason: "expo-go" | "no-device" | "no-project-id" | "web" };

/** Expo Go on Android cannot receive remote push since SDK 53; dev/production builds can. */
export function pushSupport(
  env: {
    os: string;
    isDevice: boolean;
    ownership: string | null | undefined;
    projectId: string | undefined;
  } = {
    os: Platform.OS,
    isDevice: Device.isDevice,
    ownership: Constants.appOwnership,
    projectId: (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas
      ?.projectId,
  },
): PushSupport {
  if (env.os === "web") return { ok: false, reason: "web" };
  if (env.ownership === "expo") return { ok: false, reason: "expo-go" };
  if (!env.isDevice) return { ok: false, reason: "no-device" };
  if (!env.projectId) return { ok: false, reason: "no-project-id" };
  return { ok: true, projectId: env.projectId };
}

export type PermissionState = "granted" | "denied" | "undetermined";

export async function getPermissionState(): Promise<PermissionState> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return "granted";
  return p.canAskAgain === false || p.status === "denied" ? "denied" : "undetermined";
}

/** Shows the system prompt when still undetermined. Returns the resulting state. */
export async function requestPermission(): Promise<PermissionState> {
  await ensureChannels();
  const current = await getPermissionState();
  if (current !== "undetermined") return current;
  const p = await suspendLock(() => Notifications.requestPermissionsAsync());
  return p.granted ? "granted" : "denied";
}

/**
 * Fetch this device's Expo push token and register it for the signed-in member. Returns the token,
 * or null when push is unavailable here (Expo Go, simulator, no EAS projectId) or not permitted.
 */
export async function registerDeviceForPush(): Promise<string | null> {
  const support = pushSupport();
  if (!support.ok) {
    if (__DEV__) console.log(`[push] skipped: ${support.reason}. Run "eas init" for push.`);
    return null;
  }
  if ((await getPermissionState()) !== "granted") return null;
  await ensureChannels();
  const { data: token } = await Notifications.getExpoPushTokenAsync({
    projectId: support.projectId,
  });
  await registerPushToken(getSupabase(), token, Platform.OS === "ios" ? "ios" : "android");
  return token;
}

/**
 * Sign-out step: remove this device's push token from the signed-in member so the next user of the
 * device does not get their reminders. Never throws (offline, no permission, Expo Go: all fine).
 */
export async function unregisterDeviceForPush(): Promise<void> {
  try {
    const support = pushSupport();
    if (!support.ok) return;
    const { data: token } = await Notifications.getExpoPushTokenAsync({
      projectId: support.projectId,
    });
    await unregisterPushToken(getSupabase(), token);
  } catch (e) {
    if (__DEV__) console.log("[push] unregister failed", e);
  }
}
