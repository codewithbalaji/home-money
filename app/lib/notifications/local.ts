import * as Notifications from "expo-notifications";
import i18n from "../i18n";
import { ensureChannels } from "./channels";

/** "Send test notification": a local notification a few seconds from now (works in Expo Go). */
export async function sendTestNotification(delaySeconds = 3): Promise<void> {
  await ensureChannels();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: i18n.t("mobileNotify.settings.testTitle"),
      body: i18n.t("mobileNotify.settings.testBody"),
      data: { type: "daily_nudge" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: delaySeconds,
      channelId: "reminders",
    },
  });
}
