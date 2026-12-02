import type { DebtRecord } from "@home-money/backend/api";
import { todayIn } from "@home-money/backend/dates";
import { fromMinor } from "@home-money/backend/money";
import { makeDebtSchema } from "@home-money/backend/schemas";
import type { DebtKind } from "@home-money/backend/supabase";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { fieldErrors, planErrorKey } from "../../lib/plan/forms";
import { usePlanRef, useSaveDebt } from "../../lib/plan/hooks";
import { useSettings } from "../../lib/settings";
import { Button } from "../button";
import { TextField } from "../text-field";
import { AmountField, DateField, SelectField, SwitchRow } from "./fields";

export const DEBT_KINDS: DebtKind[] = [
  "home_loan",
  "gold_loan",
  "personal_loan",
  "emi",
  "friend",
  "other",
];

const RATE = /^\d{1,3}(\.\d{1,2})?$/;

/** 10.5 (%) -> 1050 bps; null when empty; NaN when malformed. */
export function rateToBps(text: string): number | null {
  const s = text.trim();
  if (!s) return null;
  if (!RATE.test(s)) return Number.NaN;
  return Math.round(Number(s) * 100);
}

export function DebtForm({ debt }: { debt?: DebtRecord }) {
  const { t } = useTranslation();
  const router = useRouter();
  const settings = useSettings();
  const currency = settings.prefs.currency;
  const today = todayIn(settings.prefs.timezone);
  const ref = usePlanRef();
  const save = useSaveDebt();

  const [kind, setKind] = useState<DebtKind>(debt?.kind ?? "personal_loan");
  const [name, setName] = useState(debt?.name ?? "");
  const [lender, setLender] = useState(debt?.lender ?? "");
  const [principal, setPrincipal] = useState(debt ? fromMinor(debt.principalMinor, currency) : "");
  const [outstanding, setOutstanding] = useState(
    debt ? fromMinor(debt.outstandingMinor, currency) : "",
  );
  const [rate, setRate] = useState(
    debt?.interestRateBps != null ? String(debt.interestRateBps / 100) : "",
  );
  const [emi, setEmi] = useState(debt?.emiMinor != null ? fromMinor(debt.emiMinor, currency) : "");
  const [tenure, setTenure] = useState(debt?.tenureMonths ? String(debt.tenureMonths) : "");
  const [startOn, setStartOn] = useState<string>(debt?.startOn ?? today);
  const [dueOn, setDueOn] = useState<string | null>(debt?.dueOn ?? null);
  const [auctionOn, setAuctionOn] = useState<string | null>(debt?.auctionOn ?? null);
  const [assetId, setAssetId] = useState<string | null>(debt?.pledgedAssetId ?? null);
  const [closed, setClosed] = useState(debt?.status === "closed");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string | null>(null);

  const submit = async () => {
    const bps = rateToBps(rate);
    const parsed = makeDebtSchema(currency).safeParse({
      kind,
      name,
      lender: lender.trim() || undefined,
      principal,
      outstanding: outstanding.trim() || undefined,
      interestRateBps: bps,
      emi: emi.trim() || null,
      tenureMonths: tenure.trim() ? Number(tenure) : null,
      startOn,
      dueOn,
      auctionOn: kind === "gold_loan" ? auctionOn : null,
      pledgedAssetId: assetId,
      status: closed ? "closed" : "active",
    });
    const errs = parsed.success ? {} : fieldErrors(parsed.error.issues, t);
    if (Number.isNaN(bps)) errs.interestRateBps = t("validation.rate.invalid");
    if (!parsed.success || Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setFailed(null);
    const v = parsed.data;
    const base = {
      kind: v.kind,
      name: v.name,
      lender: v.lender ?? null,
      principalMinor: v.principal,
      interestRateBps: v.interestRateBps ?? null,
      emiMinor: v.emi ?? null,
      tenureMonths: v.tenureMonths ?? null,
      startOn: v.startOn,
      dueOn: v.dueOn ?? null,
      auctionOn: v.auctionOn ?? null,
      pledgedAssetId: v.pledgedAssetId ?? null,
    };
    // Editing the balance is a manual adjustment: only send it when the user changed it.
    const outstandingChanged =
      v.outstanding !== undefined && (!debt || v.outstanding !== debt.outstandingMinor);
    try {
      await save.mutateAsync({
        ...(debt ? { id: debt.id } : {}),
        input: {
          ...base,
          ...(v.outstanding !== undefined && !debt ? { outstandingMinor: v.outstanding } : {}),
        },
        ...(debt
          ? {
              patch: {
                ...base,
                ...(outstandingChanged && v.outstanding !== undefined
                  ? { outstandingMinor: v.outstanding }
                  : {}),
                status: v.status,
              },
            }
          : {}),
      });
      router.back();
    } catch (e) {
      setFailed(t(planErrorKey(e)));
    }
  };

  return (
    <View className="gap-4">
      <SelectField
        label={t("mobilePlan.loan.kind")}
        options={DEBT_KINDS.map((k) => ({ value: k, label: t(`mobilePlan.loan.kinds.${k}`) }))}
        value={kind}
        onChange={(k) => k && setKind(k)}
      />
      <TextField
        label={t("mobilePlan.form.name")}
        value={name}
        onChangeText={setName}
        error={errors.name}
        maxLength={80}
      />
      <TextField
        label={t("mobilePlan.loan.lender")}
        value={lender}
        onChangeText={setLender}
        error={errors.lender}
        maxLength={80}
      />
      <AmountField
        label={t("mobilePlan.loan.principal")}
        value={principal}
        onChange={setPrincipal}
        error={errors.principal}
      />
      <AmountField
        label={t("mobilePlan.loan.outstanding")}
        value={outstanding}
        onChange={setOutstanding}
        error={errors.outstanding}
        hint={
          <Text className="font-sans text-caption text-text-muted">
            {debt ? t("mobilePlan.loan.outstandingEditHint") : t("mobilePlan.loan.outstandingHint")}
          </Text>
        }
      />
      <AmountField
        label={t("mobilePlan.loan.rate")}
        value={rate}
        onChange={setRate}
        error={errors.interestRateBps}
      />
      <AmountField
        label={t("mobilePlan.loan.emi")}
        value={emi}
        onChange={setEmi}
        error={errors.emi}
      />
      <TextField
        label={t("mobilePlan.loan.tenure")}
        value={tenure}
        onChangeText={(v) => setTenure(v.replace(/[^0-9]/g, ""))}
        keyboardType="number-pad"
        maxLength={4}
        error={errors.tenureMonths}
      />
      <DateField
        label={t("mobilePlan.loan.startOn")}
        value={startOn}
        today={today}
        onChange={(d) => setStartOn(d ?? today)}
        error={errors.startOn}
      />
      <DateField
        label={t("mobilePlan.loan.dueOn")}
        value={dueOn}
        today={today}
        onChange={setDueOn}
        clearable
        error={errors.dueOn}
      />
      {kind === "gold_loan" ? (
        <DateField
          label={t("mobilePlan.loan.auctionOn")}
          value={auctionOn}
          today={today}
          onChange={setAuctionOn}
          clearable
          error={errors.auctionOn}
        />
      ) : null}
      <SelectField
        label={t("mobilePlan.loan.pledged")}
        options={ref.data.assets.map((a) => ({ value: a.id, label: a.name }))}
        value={assetId}
        onChange={setAssetId}
        clearLabel={t("mobilePlan.form.none")}
        placeholder={t("mobilePlan.form.none")}
      />
      {debt ? (
        <SwitchRow label={t("mobilePlan.loan.markClosed")} value={closed} onChange={setClosed} />
      ) : null}
      {failed ? (
        <Text accessibilityRole="alert" className="font-sans text-small text-danger">
          {failed}
        </Text>
      ) : null}
      <Button label={t("mobile.common.save")} onPress={submit} loading={save.isPending} />
    </View>
  );
}
