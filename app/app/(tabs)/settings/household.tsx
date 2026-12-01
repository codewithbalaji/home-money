import { getPreset } from "@home-money/backend/locale";
import { fromMinor } from "@home-money/backend/money";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AdminScreen } from "../../../components/settings/admin-gate";
import { DeleteHouseholdSheet } from "../../../components/settings/delete-household-sheet";
import { EditRow } from "../../../components/settings/edit-sheet";
import { Note, Row, SettingsGroup } from "../../../components/settings/list";
import { PickerRow } from "../../../components/settings/option-sheet";
import { TimeRow } from "../../../components/settings/time-row";
import { useToast } from "../../../components/toast";
import { useSettings } from "../../../lib/settings";
import { settingsErrorKey } from "../../../lib/settings-screens/errors";
import {
  useCancelHouseholdDeletion,
  useHasTransactions,
  useIsAdmin,
  useUpdateGoldRate,
  useUpdateHousehold,
  useUpdateHouseholdSettings,
} from "../../../lib/settings-screens/hooks";
import {
  draftFromCountry,
  WEEK_START_NUMBER,
  weekStartFromNumber,
} from "../../../lib/settings-screens/onboarding";
import { displayTime, GOLD_UNITS, VISIBILITY } from "../../../lib/settings-screens/options";
import { parseAmount, useHouseholdMoney } from "../../../lib/settings-screens/use-money";
import { useOptionLists } from "../../../lib/settings-screens/use-option-lists";

export default function HouseholdSettings() {
  const { t } = useTranslation();
  return (
    <AdminScreen title={t("mobileSettings.household.title")}>
      <HouseholdForm />
    </AdminScreen>
  );
}

function HouseholdForm() {
  const { t } = useTranslation();
  const toast = useToast();
  const settings = useSettings();
  const { context } = useIsAdmin();
  const locked = useHasTransactions().data === true;
  const updateHousehold = useUpdateHousehold();
  const updateSettings = useUpdateHouseholdSettings();
  const updateRate = useUpdateGoldRate();
  const cancelDeletion = useCancelHouseholdDeletion();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { currency, format } = useHouseholdMoney();
  const h = context?.household;
  const s = context?.settings;
  const lists = useOptionLists(h?.timezone, h?.currency_code);
  if (!h || !s) return null;

  const onError = (e: unknown) => toast.show({ message: t(settingsErrorKey(e)) });
  const saveHousehold = (patch: Parameters<typeof updateHousehold.mutate>[0]["patch"]) =>
    updateHousehold.mutate({ id: h.id, patch }, { onError });
  const saveSettings = (patch: Parameters<typeof updateSettings.mutate>[0]["patch"]) =>
    updateSettings.mutate({ id: h.id, patch }, { onError });
  const fmt = settings.prefs.time_format;
  const goldRate = (minor: bigint | null) =>
    minor === null ? t("mobileSettings.household.notSet") : format(minor);
  const rateUpdated = s.gold_rate_updated_on
    ? t("mobileSettings.household.rateUpdated", {
        date: settings.date(s.gold_rate_updated_on as never),
      })
    : undefined;
  /** Goes through update_gold_rate so every gold asset is revalued (same as Settings > Assets). */
  const saveRate = (which: "rate22kMinorPerG" | "rate24kMinorPerG", v: string) => {
    const minor = parseAmount(v, currency);
    if (minor === null || minor === 0n) return;
    updateRate.mutate({ [which]: minor }, { onError });
  };
  const amountValidator = (v: string) =>
    parseAmount(v, currency) === null ? t("mobileSettings.wallets.amountInvalid") : null;

  const changeCountry = (country: string) => {
    const d = draftFromCountry(country);
    saveHousehold({
      countryCode: d.country,
      timezone: d.timezone,
      locale: d.locale,
      fyStartMonth: d.fyStartMonth,
      weekStart: WEEK_START_NUMBER[d.weekStart],
      ...(locked ? {} : { currencyCode: d.currency }),
    });
    saveSettings({ goldUnit: getPreset(country).gold_unit });
  };

  return (
    <>
      <SettingsGroup>
        <EditRow
          label={t("mobileSettings.household.name")}
          value={h.name}
          onSave={(name) => saveHousehold({ name })}
          testID="household-name"
        />
        <PickerRow
          label={t("mobileSettings.household.country")}
          options={lists.countries}
          value={h.country_code}
          onChange={changeCountry}
          hint={t("mobileSettings.household.countryHint")}
        />
        <PickerRow
          label={t("mobileSettings.household.currency")}
          options={lists.currencies}
          value={h.currency_code}
          onChange={(currencyCode) => saveHousehold({ currencyCode })}
          disabled={locked}
          searchable
          hint={locked ? t("mobileSettings.household.currencyLocked") : undefined}
          last
          testID="household-currency"
        />
      </SettingsGroup>

      <SettingsGroup title={t("mobileSettings.household.calendar")}>
        <PickerRow
          label={t("mobileSettings.household.timezone")}
          options={lists.timezones}
          value={h.timezone}
          onChange={(timezone) => saveHousehold({ timezone })}
          searchable
        />
        <PickerRow
          label={t("mobileSettings.household.fyStart")}
          options={lists.months}
          value={String(h.fy_start_month)}
          onChange={(m) => saveHousehold({ fyStartMonth: Number(m) })}
        />
        <PickerRow
          label={t("mobileSettings.household.weekStart")}
          options={lists.weekStarts}
          value={weekStartFromNumber(h.week_start)}
          onChange={(w) =>
            saveHousehold({ weekStart: WEEK_START_NUMBER[w as keyof typeof WEEK_START_NUMBER] })
          }
        />
        <PickerRow
          label={t("mobileSettings.household.cycleDay")}
          options={lists.cycleDays}
          value={String(h.cycle_start_day)}
          onChange={(d) => saveHousehold({ cycleStartDay: Number(d) })}
          hint={t("mobileSettings.household.cycleHint")}
          last
        />
      </SettingsGroup>

      <SettingsGroup title={t("mobileSettings.household.gold")}>
        <PickerRow
          label={t("mobileSettings.household.goldUnit")}
          options={GOLD_UNITS.map((u) => ({ value: u, label: t(`mobileSettings.goldUnit.${u}`) }))}
          value={s.gold_unit}
          onChange={(goldUnit) => saveSettings({ goldUnit })}
        />
        <EditRow
          label={t("mobileSettings.household.goldRate22")}
          value={
            s.gold_rate_22k_minor_per_g === null
              ? ""
              : fromMinor(s.gold_rate_22k_minor_per_g, currency)
          }
          display={goldRate(s.gold_rate_22k_minor_per_g)}
          keyboardType="decimal-pad"
          validate={amountValidator}
          hint={rateUpdated}
          onSave={(v) => saveRate("rate22kMinorPerG", v)}
        />
        <EditRow
          label={t("mobileSettings.household.goldRate24")}
          value={
            s.gold_rate_24k_minor_per_g === null
              ? ""
              : fromMinor(s.gold_rate_24k_minor_per_g, currency)
          }
          display={goldRate(s.gold_rate_24k_minor_per_g)}
          keyboardType="decimal-pad"
          validate={amountValidator}
          hint={rateUpdated}
          onSave={(v) => saveRate("rate24kMinorPerG", v)}
          last
        />
      </SettingsGroup>

      <SettingsGroup title={t("mobileSettings.household.privacy")}>
        <PickerRow
          label={t("mobileSettings.household.visibility")}
          options={VISIBILITY.map((v) => ({
            value: v,
            label: t(`mobileSettings.visibility.${v}`),
          }))}
          value={s.personal_spend_visibility}
          onChange={(personalSpendVisibility) => saveSettings({ personalSpendVisibility })}
          hint={t("mobileSettings.household.visibilityHint")}
        />
        <EditRow
          label={t("mobileSettings.household.noteAbove")}
          value={
            s.require_note_above_minor === null
              ? ""
              : fromMinor(s.require_note_above_minor, currency)
          }
          display={
            s.require_note_above_minor === null
              ? t("mobileSettings.household.off")
              : format(s.require_note_above_minor)
          }
          keyboardType="decimal-pad"
          allowEmpty
          validate={amountValidator}
          hint={t("mobileSettings.household.noteAboveHint")}
          onSave={(v) =>
            saveSettings({ requireNoteAboveMinor: v === "" ? null : parseAmount(v, currency) })
          }
        />
        <TimeRow
          label={t("mobileSettings.household.reminderTime")}
          value={s.default_reminder_time}
          display={displayTime(s.default_reminder_time, fmt)}
          onChange={(time) => saveSettings({ defaultReminderTime: time })}
          last
        />
      </SettingsGroup>
      <Note>{t("mobileSettings.household.note")}</Note>

      <SettingsGroup title={t("mobileP4.householdDeletion.row")}>
        {context?.deletionRequestedAt ? (
          <Row
            label={t("mobileP4.householdDeletion.cancel")}
            onPress={() => cancelDeletion.mutate(undefined, { onError })}
            last
          />
        ) : (
          <Row
            label={t("mobileP4.householdDeletion.row")}
            onPress={() => setDeleteOpen(true)}
            last
          />
        )}
      </SettingsGroup>
      <DeleteHouseholdSheet
        visible={deleteOpen}
        name={h.name}
        onClose={() => setDeleteOpen(false)}
      />
    </>
  );
}
