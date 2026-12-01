import { Delete, Lock } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "../../components/button";
import { useAuth } from "../auth/auth-provider";
import { useTheme } from "../theme-provider";
import { useLock } from "./lock-provider";
import { clearPin } from "./pin";
import { attemptsLeft, cooldownRemainingMs, PIN_MAX_LENGTH, PIN_MIN_LENGTH } from "./state";
import { useSecureScreen } from "./use-secure-screen";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

/** Shared PIN keypad: used by the lock screen and by PIN setup. */
export function PinPad({
  value,
  onChange,
  onSubmit,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const press = (d: string) => {
    if (!disabled && value.length < PIN_MAX_LENGTH) onChange(value + d);
  };
  const key = (label: string, onPress: () => void, a11y: string, testID: string) => (
    <Pressable
      key={testID}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      disabled={disabled}
      onPress={onPress}
      className="h-16 flex-1 items-center justify-center rounded-control active:bg-surface-muted"
    >
      <Text className="font-inter-medium text-page text-text">{label}</Text>
    </Pressable>
  );
  return (
    <View className="w-full max-w-xs gap-2">
      <View
        accessible
        accessibilityLabel={t("mobileNotify.lock.pinDots", {
          filled: value.length,
          total: PIN_MAX_LENGTH,
        })}
        className="mb-4 flex-row justify-center gap-3"
      >
        {Array.from({ length: PIN_MAX_LENGTH }, (_, i) => (
          <View
            key={i}
            className={`size-3 rounded-full border ${i < value.length ? "border-primary bg-primary" : "border-border"}`}
          />
        ))}
      </View>
      {[0, 3, 6].map((start) => (
        <View key={start} className="flex-row gap-2">
          {KEYS.slice(start, start + 3).map((d) =>
            key(d, () => press(d), t("mobileNotify.lock.digit", { digit: d }), `pin-key-${d}`),
          )}
        </View>
      ))}
      <View className="flex-row gap-2">
        <Pressable
          testID="pin-submit"
          accessibilityRole="button"
          accessibilityLabel={t("mobile.common.save")}
          disabled={disabled || value.length < PIN_MIN_LENGTH}
          onPress={onSubmit}
          className="h-16 flex-1 items-center justify-center rounded-control bg-primary disabled:opacity-40"
        >
          <Text className="font-inter-semibold text-body text-on-primary">
            {t("mobileNotify.lock.ok")}
          </Text>
        </Pressable>
        {key("0", () => press("0"), t("mobileNotify.lock.digit", { digit: "0" }), "pin-key-0")}
        <Pressable
          testID="pin-delete"
          accessibilityRole="button"
          accessibilityLabel={t("mobileNotify.lock.delete")}
          disabled={disabled}
          onPress={() => onChange(value.slice(0, -1))}
          className="h-16 flex-1 items-center justify-center rounded-control active:bg-surface-muted"
        >
          <Delete size={24} color={colors.text} strokeWidth={1.75} />
        </Pressable>
      </View>
    </View>
  );
}

/** Full-screen opaque lock. Biometric first (when chosen), PIN as fallback, sign out as last resort. */
export function LockScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();
  const lock = useLock();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  useSecureScreen(true);

  const remaining = Math.ceil(cooldownRemainingMs(lock.attempts, now) / 1000);
  const coolingDown = remaining > 0;

  useEffect(() => {
    if (!coolingDown) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [coolingDown]);

  const wantsBiometric = lock.mode === "biometric" && lock.biometric === true;
  const { tryBiometric } = lock;
  useEffect(() => {
    if (wantsBiometric) void tryBiometric();
  }, [wantsBiometric, tryBiometric]);

  const showPin = lock.hasPin === true;

  const submit = useCallback(async () => {
    const result = await lock.tryPin(pin);
    setPin("");
    setNow(Date.now());
    setError(result === "ok" ? null : result);
  }, [lock, pin]);

  // Auto-submit at the maximum length so a 6 digit PIN needs no extra tap.
  useEffect(() => {
    if (showPin && pin.length === PIN_MAX_LENGTH) void submit();
  }, [pin, showPin, submit]);

  const forgot = async () => {
    await clearPin();
    await signOut();
  };

  return (
    <View
      testID="lock-screen"
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 },
      ]}
      className="items-center gap-6 bg-bg px-4"
    >
      <Lock size={32} color={colors.primary} strokeWidth={1.75} />
      <Text accessibilityRole="header" className="font-inter-semibold text-page text-text">
        {t("mobileNotify.lock.unlockTitle")}
      </Text>
      {showPin ? (
        <>
          <Text className="font-sans text-body text-text-muted">
            {t("mobileNotify.lock.enterPin")}
          </Text>
          <PinPad value={pin} onChange={setPin} onSubmit={submit} disabled={coolingDown} />
          {coolingDown ? (
            <Text
              accessibilityRole="alert"
              className="text-center font-sans text-small text-danger"
            >
              {t("mobileNotify.lock.cooldown", { seconds: remaining })}
            </Text>
          ) : error === "wrong" ? (
            <Text
              accessibilityRole="alert"
              className="text-center font-sans text-small text-danger"
            >
              {t("mobileNotify.lock.wrongPin", { count: attemptsLeft(lock.attempts) })}
            </Text>
          ) : null}
        </>
      ) : null}
      {wantsBiometric ? (
        <Button
          variant={showPin ? "secondary" : "primary"}
          label={showPin ? t("mobileNotify.lock.useBiometric") : t("mobileNotify.lock.tryAgain")}
          onPress={() => void tryBiometric()}
          className="w-full max-w-xs"
        />
      ) : null}
      <View className="flex-1" />
      <Text className="text-center font-sans text-small text-text-muted">
        {t("mobileNotify.lock.signOutHint")}
      </Text>
      <Button
        variant="ghost"
        label={t("mobileNotify.lock.forgotPin")}
        onPress={() => void forgot()}
      />
    </View>
  );
}
