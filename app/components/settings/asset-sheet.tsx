import type { AssetRecord } from "@home-money/backend/api";
import type { GoldPurity, GoldUnit } from "@home-money/backend/finance";
import { fromMinor } from "@home-money/backend/money";
import type { AssetKind, AssetStatus } from "@home-money/backend/supabase";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text, View } from "react-native";
import {
  ASSET_KINDS,
  type AssetForm,
  buildAssetInput,
  goldPreview,
  quantityText,
} from "../../lib/data/assets";
import { useSettings } from "../../lib/settings";
import { Button } from "../button";
import { SegmentedControl } from "../segmented-control";
import { Sheet } from "../sheet";
import { TextField } from "../text-field";

type Input = Extract<ReturnType<typeof buildAssetInput>, { ok: true }>["input"];

const STATUSES: AssetStatus[] = ["held", "pledged", "sold"];

/** Add / edit an asset. Gold: quantity in the household unit + purity; the value follows the gold rate. */
export function AssetSheet({
  visible,
  asset,
  unit,
  currency,
  rates,
  onSave,
  onDelete,
  onClose,
}: {
  visible: boolean;
  asset: AssetRecord | null;
  unit: GoldUnit;
  currency: string;
  rates: { rate22k: bigint | null; rate24k: bigint | null };
  onSave: (input: Input) => void;
  onDelete?: (() => void) | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const settings = useSettings();
  const [form, setForm] = useState<AssetForm>(emptyForm());
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const patch = (p: Partial<AssetForm>) => {
    setForm((f) => ({ ...f, ...p }));
    setError(null);
  };
  const initialQty = asset?.goldGrams ? quantityText(asset.goldGrams, unit) : "";

  useEffect(() => {
    if (!visible) return;
    setConfirmDelete(false);
    setError(null);
    setForm(
      asset
        ? {
            kind: asset.kind,
            name: asset.name,
            status: asset.status,
            value: asset.kind === "gold" ? "" : fromMinor(asset.valueMinor, currency),
            quantity: initialQty,
            purity: asset.goldPurity ?? 22,
          }
        : emptyForm(),
    );
  }, [visible, asset, currency, initialQty]);

  const gold = form.kind === "gold";
  const preview = gold ? goldPreview(form.quantity, unit, form.purity, rates) : null;
  const unitName = t(`mobileSettings.goldUnit.${unit}`);

  const submit = () => {
    const result = buildAssetInput(form, {
      unit,
      currency,
      rates,
      keepGrams: asset?.goldGrams ? { text: initialQty, grams: asset.goldGrams } : undefined,
    });
    if (!result.ok) return setError(t(`mobileReports.assets.error.${result.error}`));
    onSave(result.input);
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={asset ? t("mobileReports.assets.edit") : t("mobileReports.assets.add")}
    >
      <ScrollView keyboardShouldPersistTaps="handled">
        <View className="gap-4 pb-2">
          <View className="flex-row flex-wrap gap-2">
            {ASSET_KINDS.map((k: AssetKind) => {
              const selected = k === form.kind;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => patch({ kind: k })}
                  className={`min-h-10 justify-center rounded-full border px-4 ${
                    selected ? "border-primary bg-primary-soft" : "border-border bg-surface"
                  }`}
                >
                  <Text className="font-inter-medium text-small text-text">
                    {t(`mobileReports.assetKind.${k}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <TextField
            label={t("mobileReports.assets.name")}
            value={form.name}
            onChangeText={(name) => patch({ name })}
            autoCapitalize="words"
          />
          {gold ? (
            <>
              <TextField
                label={t("mobileReports.assets.quantity", { unit: unitName })}
                value={form.quantity}
                onChangeText={(quantity) => patch({ quantity })}
                keyboardType="decimal-pad"
                placeholder="0"
              />
              <SegmentedControl
                options={[
                  { value: "22", label: t("mobileReports.assets.purity", { karat: 22 }) },
                  { value: "24", label: t("mobileReports.assets.purity", { karat: 24 }) },
                ]}
                value={String(form.purity)}
                onChange={(v) => patch({ purity: Number(v) as GoldPurity })}
              />
              <Text testID="gold-preview" className="font-inter-medium text-body text-text">
                {preview
                  ? t("mobileReports.assets.goldValue", {
                      grams: preview.grams,
                      value: settings.money(preview.valueMinor, { ignoreHide: true }),
                    })
                  : t("mobileReports.assets.goldNoRate")}
              </Text>
            </>
          ) : (
            <TextField
              label={t("mobileReports.assets.value", { currency })}
              value={form.value}
              onChangeText={(value) => patch({ value })}
              keyboardType="decimal-pad"
              placeholder="0"
            />
          )}
          <SegmentedControl
            options={STATUSES.map((s) => ({
              value: s,
              label: t(`mobileReports.assets.status.${s}`),
            }))}
            value={form.status}
            onChange={(status) => patch({ status })}
          />
          {error ? (
            <Text accessibilityRole="alert" className="font-sans text-small text-danger">
              {error}
            </Text>
          ) : null}
          <Button label={t("mobile.common.save")} onPress={submit} />
          {asset && onDelete ? (
            <Button
              variant="ghost"
              label={
                confirmDelete
                  ? t("mobileReports.assets.confirmDelete")
                  : t("mobileReports.assets.delete")
              }
              onPress={() => {
                if (!confirmDelete) return setConfirmDelete(true);
                onDelete();
                onClose();
              }}
            />
          ) : null}
        </View>
      </ScrollView>
    </Sheet>
  );
}

function emptyForm(): AssetForm {
  return { kind: "property", name: "", status: "held", value: "", quantity: "", purity: 22 };
}
