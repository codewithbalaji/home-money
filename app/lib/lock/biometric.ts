import * as LocalAuthentication from "expo-local-authentication";
import i18n from "../i18n";
import { suspendLock } from "./suspend";

export async function biometricAvailable(): Promise<boolean> {
  try {
    return (
      (await LocalAuthentication.hasHardwareAsync()) &&
      (await LocalAuthentication.isEnrolledAsync())
    );
  } catch {
    return false;
  }
}

/** One system biometric prompt. The OS may offer its own device PIN as a fallback. */
export async function authenticate(promptMessage?: string): Promise<boolean> {
  try {
    const res = await suspendLock(() =>
      LocalAuthentication.authenticateAsync({
        promptMessage: promptMessage ?? i18n.t("mobileNotify.lock.biometricPrompt"),
        cancelLabel: i18n.t("mobile.common.cancel"),
        disableDeviceFallback: false,
      }),
    );
    return res.success;
  } catch {
    return false;
  }
}
