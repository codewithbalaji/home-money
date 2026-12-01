import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppState, Linking, Text } from "react-native";
import { Note, Row, SettingsGroup, SwitchRow } from "../../../components/settings/list";
import { SubScreen } from "../../../components/settings/sub-screen";
import { TimeRow } from "../../../components/settings/time-row";
import { useToast } from "../../../components/toast";
import { sendTestNotification } from "../../../lib/notifications/local";
import {
  getPermissionState,
  type PermissionState,
  pushSupport,
  registerDeviceForPush,
  requestPermission,
} from "../../../lib/notifications/push";
import { useMyContext, useUpdatePreferences } from "../../../lib/settings-screens/hooks";
import { displayTime } from "../../../lib/settings-screens/options";

export default function Notifications() {
  const { t } = useTranslation();
  const ctx = useMyContext().data;
  const { mutate } = useUpdatePreferences();
  const toast = useToast();
  const [permission, setPermission] = useState<PermissionState | null>(null);
  const support = pushSupport();
  const checkPermission = useCallback(async () => {
    try {
      setPermission(await getPermissionState());
    } catch {
      setPermission(null);
    }
  }, []);
  useEffect(() => {
    void checkPermission();
    const sub = AppState.addEventListener(
      "change",
      (s) => s === "active" && void checkPermission(),
    );
    return () => sub.remove();
  }, [checkPermission]);
  const enable = async () => {
    if (permission === "denied") {
      await Linking.openSettings();
      return;
    }
    setPermission(await requestPermission());
    await registerDeviceForPush().catch(() => null);
  };
  const test = async () => {
    if ((await getPermissionState()) !== "granted") {
      await enable();
      return;
    }
    await sendTestNotification();
    toast.show({ message: t("mobileNotify.settings.testHint") });
  };
  const prefs = ctx?.preferences ?? null;
  if (!ctx || !prefs) {
    return (
      <SubScreen title={t("mobileSettings.notifications.title")}>
        <Text className="font-sans text-body text-text-muted">{t("mobile.common.loading")}</Text>
      </SubScreen>
    );
  }
  const fmt = prefs.time_format === "h24" ? "24h" : "12h";
  const nudgeTime = prefs.daily_nudge_time ?? ctx.settings.default_reminder_time;
  const quietOn = prefs.quiet_hours_start !== null && prefs.quiet_hours_end !== null;
  return (
    <SubScreen title={t("mobileSettings.notifications.title")}>
      {permission !== null && permission !== "granted" ? (
        <SettingsGroup>
          <Row
            testID="notify-enable"
            label={t("mobileNotify.settings.deviceOff")}
            hint={t("mobileNotify.settings.deviceOffHint")}
            value={
              permission === "denied"
                ? t("mobileNotify.settings.openSettings")
                : t("mobileNotify.settings.enable")
            }
            onPress={() => void enable()}
            last
          />
        </SettingsGroup>
      ) : null}
      <SettingsGroup>
        <SwitchRow
          label={t("mobileSettings.notifications.daily")}
          hint={t("mobileSettings.notifications.dailyHint")}
          value={prefs.notify_daily_nudge}
          onValueChange={(v) => mutate({ notify_daily_nudge: v })}
          testID="notify-daily"
        />
        <TimeRow
          label={t("mobileSettings.notifications.dailyTime")}
          value={nudgeTime}
          display={displayTime(nudgeTime, fmt)}
          disabled={!prefs.notify_daily_nudge}
          onChange={(time) => mutate({ daily_nudge_time: time })}
          last
        />
      </SettingsGroup>
      <SettingsGroup>
        <SwitchRow
          label={t("mobileSettings.notifications.bills")}
          value={prefs.notify_bills}
          onValueChange={(v) => mutate({ notify_bills: v })}
        />
        <SwitchRow
          label={t("mobileSettings.notifications.debtDates")}
          hint={t("mobileSettings.notifications.debtDatesHint")}
          value={prefs.notify_debt_dates}
          onValueChange={(v) => mutate({ notify_debt_dates: v })}
        />
        <SwitchRow
          label={t("mobileSettings.notifications.monthly")}
          value={prefs.notify_monthly_summary}
          onValueChange={(v) => mutate({ notify_monthly_summary: v })}
          last
        />
      </SettingsGroup>
      <SettingsGroup title={t("mobileSettings.notifications.quiet")}>
        <SwitchRow
          label={t("mobileSettings.notifications.quietOn")}
          value={quietOn}
          onValueChange={(v) =>
            mutate(
              v
                ? { quiet_hours_start: "22:30:00", quiet_hours_end: "07:00:00" }
                : { quiet_hours_start: null, quiet_hours_end: null },
            )
          }
          testID="notify-quiet"
        />
        <TimeRow
          label={t("mobileSettings.notifications.quietFrom")}
          value={prefs.quiet_hours_start}
          display={displayTime(prefs.quiet_hours_start, fmt)}
          disabled={!quietOn}
          onChange={(time) => mutate({ quiet_hours_start: time })}
        />
        <TimeRow
          label={t("mobileSettings.notifications.quietTo")}
          value={prefs.quiet_hours_end}
          display={displayTime(prefs.quiet_hours_end, fmt)}
          disabled={!quietOn}
          onChange={(time) => mutate({ quiet_hours_end: time })}
          last
        />
      </SettingsGroup>
      <SettingsGroup>
        <Row
          testID="notify-test"
          label={t("mobileNotify.settings.test")}
          hint={t("mobileNotify.settings.testHint")}
          onPress={() => void test()}
          last
        />
      </SettingsGroup>
      <Note>{t("mobileNotify.settings.note")}</Note>
      {!support.ok && support.reason === "expo-go" ? (
        <Note>{t("mobileNotify.settings.unsupported")}</Note>
      ) : null}
      {!support.ok && support.reason === "no-project-id" ? (
        <Note>{t("mobileNotify.settings.setupMissing")}</Note>
      ) : null}
    </SubScreen>
  );
}
