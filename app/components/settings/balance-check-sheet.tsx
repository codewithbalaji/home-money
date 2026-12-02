import type { BalanceCheckResult } from "@home-money/backend/api";
import { todayIn } from "@home-money/backend/dates";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";
import { canBook, gapKind, gapMagnitude } from "../../lib/data/balance-check";
import { useBalanceChecks } from "../../lib/data/report-hooks";
import { useSettings } from "../../lib/settings";
import { settingsErrorKey } from "../../lib/settings-screens/errors";
import { useAdjustBalanceCheck, useRecordBalanceCheck } from "../../lib/settings-screens/hooks";
import { parseAmount } from "../../lib/settings-screens/use-money";
import { Button } from "../button";
import { Sheet } from "../sheet";
import { TextField } from "../text-field";
import { useToast } from "../toast";

export interface CheckWallet {
  id: string;
  name: string;
}

/** Gap line: "₹300 unlogged" / "₹120 extra" / "Matches". */
export function GapText({ gapMinor }: { gapMinor: bigint }) {
  const { t } = useTranslation();
  const settings = useSettings();
  return (
    <>
      {t(`mobileReports.balanceCheck.gap.${gapKind(gapMinor)}`, {
        amount: settings.money(gapMagnitude(gapMinor), { ignoreHide: true }),
      })}
    </>
  );
}

/**
 * Reconcile a wallet with the real balance: enter what the bank / UPI app shows, see expected vs
 * actual and the gap, book a positive gap as "Unlogged spend" in one tap. History per wallet below.
 */
export function BalanceCheckSheet({
  visible,
  wallets,
  currency,
  onClose,
}: {
  visible: boolean;
  wallets: CheckWallet[];
  currency: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const settings = useSettings();
  const record = useRecordBalanceCheck();
  const adjust = useAdjustBalanceCheck();
  const today = todayIn(settings.prefs.timezone);
  const [walletId, setWalletId] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(BalanceCheckResult & { booked: boolean }) | null>(null);
  const range = useMemo(() => ({ from: "2000-01-01", to: today }), [today]);
  const history = useBalanceChecks(range);

  const ids = wallets.map((w) => w.id).join(",");
  useEffect(() => {
    if (!visible) return;
    const list = ids.split(",").filter(Boolean);
    setWalletId((id) => (list.includes(id) ? id : (list[0] ?? "")));
    setAmount("");
    setError(null);
    setResult(null);
  }, [visible, ids]);

  const onFail = (e: unknown) => toast.show({ message: t(settingsErrorKey(e)) });
  const check = () => {
    const minor = parseAmount(amount, currency);
    if (minor === null || amount.trim() === "" || !walletId) {
      return setError(t("mobileSettings.wallets.amountInvalid"));
    }
    record.mutate(
      { walletId, checkedOn: today, actualMinor: minor },
      { onSuccess: (r) => setResult({ ...r, booked: false }), onError: onFail },
    );
  };
  const book = () => {
    if (!result) return;
    adjust.mutate(result.checkId, {
      onSuccess: () => {
        setResult({ ...result, booked: true });
        toast.show({ message: t("mobileReports.balanceCheck.booked") });
      },
      onError: onFail,
    });
  };

  const past = (history.data ?? []).filter((c) => c.walletId === walletId).slice(0, 5);
  const money = (m: bigint) => settings.money(m, { ignoreHide: true });

  return (
    <Sheet visible={visible} onClose={onClose} title={t("mobileReports.balanceCheck.title")}>
      <ScrollView keyboardShouldPersistTaps="handled">
        <View className="gap-4 pb-2">
          {wallets.length > 1 ? (
            <View className="flex-row flex-wrap gap-2">
              {wallets.map((w) => {
                const selected = w.id === walletId;
                return (
                  <Pressable
                    key={w.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setWalletId(w.id);
                      setResult(null);
                    }}
                    className={`min-h-10 justify-center rounded-full border px-4 ${
                      selected ? "border-primary bg-primary-soft" : "border-border bg-surface"
                    }`}
                  >
                    <Text className="font-inter-medium text-small text-text">{w.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {result ? (
            <View testID="check-result" className="gap-2">
              <Row
                label={t("mobileReports.balanceCheck.expected")}
                value={money(result.expectedMinor)}
              />
              <Row
                label={t("mobileReports.balanceCheck.actual")}
                value={money(result.actualMinor)}
              />
              <Text
                testID="check-gap"
                accessibilityRole="alert"
                className="font-inter-semibold text-section text-text"
              >
                <GapText gapMinor={result.gapMinor} />
              </Text>
              {canBook(result) && !result.booked ? (
                <Button
                  label={t("mobileReports.balanceCheck.book")}
                  onPress={book}
                  loading={adjust.isPending}
                />
              ) : null}
              {result.booked ? (
                <Text className="font-sans text-small text-text-muted">
                  {t("mobileReports.balanceCheck.booked")}
                </Text>
              ) : null}
              <Button
                variant="ghost"
                label={t("mobileReports.balanceCheck.done")}
                onPress={onClose}
              />
            </View>
          ) : (
            <>
              <TextField
                label={t("mobileReports.balanceCheck.amount", { currency })}
                value={amount}
                onChangeText={(v) => {
                  setAmount(v);
                  setError(null);
                }}
                error={error ?? undefined}
                keyboardType="decimal-pad"
                placeholder="0"
              />
              <Button
                label={t("mobileReports.balanceCheck.check")}
                onPress={check}
                loading={record.isPending}
              />
            </>
          )}

          {past.length > 0 ? (
            <View testID="check-history" className="gap-1">
              <Text
                accessibilityRole="header"
                className="font-inter-medium text-small text-text-muted"
              >
                {t("mobileReports.balanceCheck.history")}
              </Text>
              {past.map((c) => (
                <View
                  key={c.checkId}
                  accessible
                  className="min-h-12 flex-row items-center gap-3 border-b border-border py-2"
                >
                  <View className="flex-1">
                    <Text className="font-sans text-body text-text">
                      {settings.date(c.checkedOn as never)}
                    </Text>
                    <Text className="font-sans text-small text-text-muted">
                      {t("mobileReports.balanceCheck.expectedActual", {
                        expected: money(c.expectedMinor),
                        actual: money(c.actualMinor),
                      })}
                    </Text>
                  </View>
                  <Text className="font-inter-medium text-small text-text">
                    <GapText gapMinor={c.gapMinor} />
                    {c.resolution === "adjusted"
                      ? ` · ${t("mobileReports.balanceCheck.bookedShort")}`
                      : ""}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </Sheet>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between">
      <Text className="font-sans text-body text-text-muted">{label}</Text>
      <Text
        className="font-inter-medium text-body text-text"
        style={{ fontVariant: ["tabular-nums"] }}
      >
        {value}
      </Text>
    </View>
  );
}
