import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import i18n from "../i18n";

export const CHANNEL_IDS = ["reminders", "bills", "loans", "summary"] as const;
export type ChannelId = (typeof CHANNEL_IDS)[number];

/** Android 8+ needs channels before any notification can show. Safe to call repeatedly. */
export async function ensureChannels(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Promise.all(
    CHANNEL_IDS.map((id) =>
      Notifications.setNotificationChannelAsync(id, {
        name: i18n.t(`mobileNotify.channels.${id}`),
        importance:
          id === "summary"
            ? Notifications.AndroidImportance.DEFAULT
            : Notifications.AndroidImportance.HIGH,
      }),
    ),
  );
}
