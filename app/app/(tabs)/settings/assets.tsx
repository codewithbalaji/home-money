import type { AssetRecord } from "@home-money/backend/api";
import { todayIn } from "@home-money/backend/dates";
import { fromMinor } from "@home-money/backend/money";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { Button } from "../../../components/button";
import { AssetSheet } from "../../../components/settings/asset-sheet";
import { EditRow } from "../../../components/settings/edit-sheet";
import { Note, SettingsGroup } from "../../../components/settings/list";
import { SubScreen } from "../../../components/settings/sub-screen";
import { useToast } from "../../../components/toast";
import { daysSince, groupAssets, quantityText } from "../../../lib/data/assets";
import { useAssets } from "../../../lib/data/report-hooks";
import { useSettings } from "../../../lib/settings";
import { settingsErrorKey } from "../../../lib/settings-screens/errors";
import {
  useCreateAsset,
  useDeleteAsset,
  useMyContext,
  useUpdateAsset,
  useUpdateGoldRate,
} from "../../../lib/settings-screens/hooks";
import { parseAmount, useHouseholdMoney } from "../../../lib/settings-screens/use-money";

export default function Assets() {
  const { t } = useTranslation();
  const toast = useToast();
  const settings = useSettings();
  const ctx = useMyContext().data;
  const isAdmin = ctx?.member.role === "admin";
  const assets = useAssets();
  const create = useCreateAsset();
  const update = useUpdateAsset();
  const remove = useDeleteAsset();
  const updateRate = useUpdateGoldRate();
  const { currency, format } = useHouseholdMoney();
  const [editing, setEditing] = useState<AssetRecord | null>(null);
  const [open, setOpen] = useState(false);

  const unit = settings.prefs.gold_unit;
  const s = ctx?.settings;
  const rates = {
    rate22k: s?.gold_rate_22k_minor_per_g ?? null,
    rate24k: s?.gold_rate_24k_minor_per_g ?? null,
  };
  const groups = groupAssets(assets.data ?? []);
  const onError = (e: unknown) => toast.show({ message: t(settingsErrorKey(e)) });
  const rateText = (minor: bigint | null) =>
    minor === null ? t("mobileSettings.household.notSet") : format(minor);
  const updated = s?.gold_rate_updated_on
    ? t("mobileReports.assets.rateUpdated", {
        days: daysSince(s.gold_rate_updated_on, todayIn(settings.prefs.timezone)),
      })
    : t("mobileReports.assets.rateNever");
  const saveRate = (which: "rate22kMinorPerG" | "rate24kMinorPerG", v: string) => {
    const minor = parseAmount(v, currency);
    if (minor === null || minor === 0n) return;
    updateRate.mutate({ [which]: minor }, { onError });
  };
  const rateValidator = (v: string) =>
    parseAmount(v, currency) === null ? t("mobileSettings.wallets.amountInvalid") : null;

  return (
    <SubScreen title={t("mobileSettings.assets.title")}>
      {groups.map((g) => (
        <SettingsGroup
          key={g.kind}
          title={`${t(`mobileReports.assetKind.${g.kind}`)} · ${settings.money(g.totalMinor)}`}
        >
          {g.items.map((a, i) => (
            <Pressable
              key={a.id}
              accessibilityRole="button"
              accessibilityLabel={`${a.name}, ${settings.money(a.valueMinor, { ignoreHide: false })}`}
              onPress={() => {
                setEditing(a);
                setOpen(true);
              }}
              className={`min-h-14 flex-row items-center gap-3 px-4 py-2 active:bg-surface-muted ${
                i === g.items.length - 1 ? "" : "border-b border-border"
              }`}
            >
              <View className="flex-1">
                <Text className="font-sans text-body text-text">{a.name}</Text>
                <Text className="font-sans text-small text-text-muted">
                  {a.kind === "gold" && a.goldGrams
                    ? `${quantityText(a.goldGrams, unit)} ${t(`mobileSettings.goldUnit.${unit}`)} · ${a.goldPurity}K · `
                    : ""}
                  {t(`mobileReports.assets.status.${a.status}`)}
                </Text>
              </View>
              <Text className="font-inter-medium text-body text-text">
                {settings.money(a.valueMinor)}
              </Text>
            </Pressable>
          ))}
        </SettingsGroup>
      ))}
      {groups.length === 0 ? (
        <Text className="font-sans text-body text-text-muted">
          {assets.isPending ? t("mobile.common.loading") : t("mobileReports.assets.none")}
        </Text>
      ) : null}
      <Button
        variant="secondary"
        label={t("mobileReports.assets.add")}
        onPress={() => {
          setEditing(null);
          setOpen(true);
        }}
      />

      {isAdmin && s ? (
        <>
          <SettingsGroup title={t("mobileReports.assets.goldRates")}>
            <EditRow
              testID="rate-22"
              label={t("mobileSettings.household.goldRate22")}
              value={
                s.gold_rate_22k_minor_per_g === null
                  ? ""
                  : fromMinor(s.gold_rate_22k_minor_per_g, currency)
              }
              display={rateText(s.gold_rate_22k_minor_per_g)}
              hint={updated}
              keyboardType="decimal-pad"
              validate={rateValidator}
              onSave={(v) => saveRate("rate22kMinorPerG", v)}
            />
            <EditRow
              testID="rate-24"
              label={t("mobileSettings.household.goldRate24")}
              value={
                s.gold_rate_24k_minor_per_g === null
                  ? ""
                  : fromMinor(s.gold_rate_24k_minor_per_g, currency)
              }
              display={rateText(s.gold_rate_24k_minor_per_g)}
              hint={updated}
              keyboardType="decimal-pad"
              validate={rateValidator}
              onSave={(v) => saveRate("rate24kMinorPerG", v)}
              last
            />
          </SettingsGroup>
          <Note>{t("mobileReports.assets.rateNote")}</Note>
        </>
      ) : null}

      <AssetSheet
        visible={open}
        asset={editing}
        unit={unit}
        currency={currency}
        rates={rates}
        onClose={() => setOpen(false)}
        onDelete={editing ? () => remove.mutate(editing.id, { onError }) : undefined}
        onSave={(input) =>
          editing
            ? update.mutate({ id: editing.id, patch: input }, { onError })
            : create.mutate(input, { onError })
        }
      />
    </SubScreen>
  );
}
