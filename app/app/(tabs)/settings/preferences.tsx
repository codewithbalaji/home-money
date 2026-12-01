import { useColorScheme } from "nativewind";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { Note, Row, SettingsGroup, SwitchRow } from "../../../components/settings/list";
import { type Option, PickerRow } from "../../../components/settings/option-sheet";
import { SubScreen } from "../../../components/settings/sub-screen";
import { languageLocale, resolveLanguage, TAMIL_AVAILABLE } from "../../../lib/i18n";
import { AppLockRows } from "../../../lib/lock/app-lock-rows";
import {
  useMyContext,
  useUpdatePreferences,
  useWallets,
} from "../../../lib/settings-screens/hooks";
import {
  DATE_FORMAT_OPTIONS,
  NUMBER_SYSTEMS,
  PAYMENT_METHODS,
  START_SCREENS,
  THEMES,
  TIME_FORMAT_OPTIONS,
} from "../../../lib/settings-screens/options";

const AUTO = "auto";

export default function Preferences() {
  const { t } = useTranslation();
  const ctx = useMyContext().data;
  const wallets = useWallets();
  const { mutate } = useUpdatePreferences();
  const { setColorScheme } = useColorScheme();
  const prefs = ctx?.preferences ?? null;

  if (!ctx || !prefs) {
    return (
      <SubScreen title={t("mobileSettings.preferences.title")}>
        <Text className="font-sans text-body text-text-muted">{t("mobile.common.loading")}</Text>
      </SubScreen>
    );
  }

  const auto: Option<string> = { value: AUTO, label: t("mobileSettings.preferences.automatic") };
  const dateOptions: Option<string>[] = [
    auto,
    ...DATE_FORMAT_OPTIONS.map((o) => ({ value: o.value, label: o.example })),
  ];
  const timeOptions: Option<string>[] = [
    auto,
    ...TIME_FORMAT_OPTIONS.map((o) => ({
      value: o.value,
      label: `${t(`mobileSettings.timeFormat.${o.value}`)} (${o.example})`,
    })),
  ];
  const numberOptions: Option<string>[] = [
    auto,
    ...NUMBER_SYSTEMS.map((n) => ({ value: n, label: t(`mobileSettings.numberSystem.${n}`) })),
  ];
  const mine = (wallets.data ?? []).filter((w) => w.memberId === ctx.member.id);
  const walletOptions: Option<string>[] = mine.map((w) => ({ value: w.id, label: w.name }));

  return (
    <SubScreen title={t("mobileSettings.preferences.title")}>
      <SettingsGroup title={t("mobileSettings.preferences.display")}>
        {TAMIL_AVAILABLE ? (
          <PickerRow
            label={t("mobileSettings.preferences.language")}
            options={[
              { value: "en", label: t("mobileSettings.preferences.english") },
              { value: "ta", label: t("mobileP4.language.tamil") },
            ]}
            value={resolveLanguage([prefs.locale, ctx.household.locale])}
            onChange={(lang) =>
              mutate({ locale: languageLocale(lang, prefs.locale ?? ctx.household.locale) })
            }
            testID="pref-language"
          />
        ) : (
          <Row
            label={t("mobileSettings.preferences.language")}
            value={t("mobileSettings.preferences.english")}
            hint={t("mobileSettings.preferences.tamilSoon")}
            disabled
          />
        )}
        <PickerRow
          label={t("mobileSettings.preferences.dateFormat")}
          options={dateOptions}
          value={prefs.date_format ?? AUTO}
          onChange={(v) =>
            mutate({ date_format: v === AUTO ? null : (v as typeof prefs.date_format) })
          }
          testID="pref-date-format"
        />
        <PickerRow
          label={t("mobileSettings.preferences.timeFormat")}
          options={timeOptions}
          value={prefs.time_format ?? AUTO}
          onChange={(v) =>
            mutate({ time_format: v === AUTO ? null : (v as typeof prefs.time_format) })
          }
        />
        <PickerRow
          label={t("mobileSettings.preferences.numberStyle")}
          options={numberOptions}
          value={prefs.number_system ?? AUTO}
          onChange={(v) =>
            mutate({ number_system: v === AUTO ? null : (v as typeof prefs.number_system) })
          }
        />
        <SwitchRow
          label={t("mobileSettings.preferences.shortAmounts")}
          hint={t("mobileSettings.preferences.shortAmountsHint")}
          value={prefs.compact_amounts}
          onValueChange={(v) => mutate({ compact_amounts: v })}
          testID="pref-compact"
        />
        <PickerRow
          label={t("mobileSettings.preferences.theme")}
          options={THEMES.map((v) => ({ value: v, label: t(`mobileSettings.theme.${v}`) }))}
          value={prefs.theme}
          onChange={(v) => {
            setColorScheme(v);
            mutate({ theme: v });
          }}
          last
        />
      </SettingsGroup>

      <SettingsGroup title={t("mobileSettings.preferences.quickAdd")}>
        <PickerRow
          label={t("mobileSettings.preferences.defaultWallet")}
          options={walletOptions}
          value={prefs.default_wallet_id}
          onChange={(v) => mutate({ default_wallet_id: v })}
        />
        <PickerRow
          label={t("mobileSettings.preferences.defaultPayment")}
          options={PAYMENT_METHODS.map((v) => ({
            value: v,
            label: t(`mobileSettings.payment.${v}`),
          }))}
          value={prefs.default_payment_method}
          onChange={(v) => mutate({ default_payment_method: v })}
        />
        <PickerRow
          label={t("mobileSettings.preferences.startScreen")}
          options={START_SCREENS.map((v) => ({
            value: v,
            label: t(`mobileSettings.startScreen.${v}`),
          }))}
          value={prefs.start_screen}
          onChange={(v) => mutate({ start_screen: v })}
        />
        <SwitchRow
          label={t("mobileSettings.preferences.haptics")}
          value={prefs.haptics}
          onValueChange={(v) => mutate({ haptics: v })}
          testID="pref-haptics"
          last
        />
      </SettingsGroup>

      <SettingsGroup title={t("mobileSettings.preferences.privacy")}>
        <SwitchRow
          label={t("mobileSettings.preferences.hideAmounts")}
          hint={t("mobileSettings.preferences.hideAmountsHint")}
          value={prefs.hide_amounts}
          onValueChange={(v) => mutate({ hide_amounts: v })}
          testID="pref-hide-amounts"
        />
        <AppLockRows last />
      </SettingsGroup>
      <Note>{t("mobileSettings.preferences.syncNote")}</Note>
    </SubScreen>
  );
}
