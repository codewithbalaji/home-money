import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PickerRow } from "../../components/settings/option-sheet";
import { useToast } from "../../components/toast";
import { useMyContext, useUpdatePreferences } from "../settings-screens/hooks";
import { authenticate, biometricAvailable } from "./biometric";
import { clearPin, savePin } from "./pin";
import { PinSetupSheet } from "./pin-setup";
import { type LockAfter, type LockMode, toLockAfter } from "./state";
import { useLockRefresh } from "./use-lock-refresh";

/**
 * Settings > Preferences rows: app lock mode (Off / Fingerprint or face / PIN) and lock timeout.
 * Choosing PIN asks for the PIN twice; choosing biometric needs one successful prompt first.
 */
export function AppLockRows({ last }: { last?: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const prefs = useMyContext().data?.preferences ?? null;
  const { mutate } = useUpdatePreferences();
  const refresh = useLockRefresh();
  const [settingPin, setSettingPin] = useState(false);
  if (!prefs) return null;
  const mode: LockMode = prefs.app_lock;
  const lockAfter = toLockAfter(prefs.lock_after_minutes);

  const choose = async (next: LockMode) => {
    if (next === mode) return;
    if (next === "pin") {
      setSettingPin(true);
      return;
    }
    if (next === "biometric") {
      if (!(await biometricAvailable())) {
        toast.show({ message: t("mobileNotify.lock.biometricUnavailable") });
        return;
      }
      if (!(await authenticate())) return;
    }
    if (next === "none") await clearPin();
    mutate({ app_lock: next });
    await refresh();
  };

  return (
    <>
      <PickerRow<LockMode>
        label={t("mobileNotify.lock.row")}
        testID="pref-app-lock"
        options={[
          { value: "none", label: t("mobileNotify.lock.off") },
          { value: "biometric", label: t("mobileNotify.lock.biometric") },
          { value: "pin", label: t("mobileNotify.lock.pin") },
        ]}
        value={mode}
        onChange={(v) => void choose(v)}
        last={last && mode === "none"}
      />
      {mode !== "none" ? (
        <PickerRow<`${LockAfter}`>
          label={t("mobileNotify.lock.lockAfter")}
          testID="pref-lock-after"
          options={[
            { value: "0", label: t("mobileNotify.lock.immediately") },
            { value: "1", label: t("mobileNotify.lock.after1") },
            { value: "5", label: t("mobileNotify.lock.after5") },
          ]}
          value={`${lockAfter}`}
          onChange={(v) => mutate({ lock_after_minutes: Number(v) })}
          last={last}
        />
      ) : null}
      <PinSetupSheet
        visible={settingPin}
        onClose={() => setSettingPin(false)}
        onDone={async (pin) => {
          await savePin(pin);
          setSettingPin(false);
          mutate({ app_lock: "pin" });
          await refresh();
          toast.show({ message: t("mobileNotify.lock.pinSaved") });
        }}
      />
    </>
  );
}
