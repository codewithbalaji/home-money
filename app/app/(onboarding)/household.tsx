import { createHousehold } from "@home-money/backend/api";
import { DEFAULT_COUNTRY } from "@home-money/backend/locale";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { Button } from "../../components/button";
import { Screen } from "../../components/screen";
import { SettingsGroup } from "../../components/settings/list";
import { PickerRow } from "../../components/settings/option-sheet";
import { TextField } from "../../components/text-field";
import { useAuth } from "../../lib/auth/auth-provider";
import { api } from "../../lib/settings-screens/client";
import {
  defaultDisplayName,
  draftFromCountry,
  type HouseholdDraft,
  onboardingErrorKey,
  toCreateInput,
} from "../../lib/settings-screens/onboarding";
import { useOptionLists } from "../../lib/settings-screens/use-option-lists";

/** Step 1: create a household (country prefills everything) or go enter an invite code. */
export default function HouseholdOnboarding() {
  const { t } = useTranslation();
  const router = useRouter();
  const { session, signOut } = useAuth();
  const [draft, setDraft] = useState<HouseholdDraft>(() => draftFromCountry(DEFAULT_COUNTRY));
  const [name, setName] = useState(() => t("mobileOnboarding.household.defaultName"));
  const [displayName, setDisplayName] = useState(() => defaultDisplayName(session?.user));
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lists = useOptionLists(draft.timezone, draft.currency);

  const ready = name.trim().length > 0 && displayName.trim().length > 0;
  const patch = (p: Partial<HouseholdDraft>) => setDraft((d) => ({ ...d, ...p }));

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      await createHousehold(api(), toCreateInput(draft, name, displayName));
      router.replace("/(onboarding)/wallets");
    } catch (e) {
      setError(t(onboardingErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={t("mobileOnboarding.household.title")}>
      <Text className="font-sans text-body text-text-muted">
        {t("mobileOnboarding.household.body")}
      </Text>
      <View className="gap-4">
        <TextField
          label={t("mobileOnboarding.household.name")}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
        />
        <TextField
          label={t("mobileOnboarding.displayName")}
          value={displayName}
          onChangeText={setDisplayName}
          autoCapitalize="words"
          autoComplete="name"
        />
        <SettingsGroup>
          <PickerRow
            label={t("mobileSettings.household.country")}
            options={lists.countries}
            value={draft.country}
            onChange={(c) => setDraft(draftFromCountry(c))}
            last
            testID="country-row"
          />
        </SettingsGroup>
        <Text className="font-sans text-small text-text-muted">
          {t("mobileOnboarding.household.presetNote")}
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: more }}
        onPress={() => setMore((m) => !m)}
        className="min-h-12 justify-center"
      >
        <Text className="font-inter-medium text-body text-primary">
          {more
            ? t("mobileOnboarding.household.lessOptions")
            : t("mobileOnboarding.household.moreOptions")}
        </Text>
      </Pressable>
      {more ? (
        <SettingsGroup>
          <PickerRow
            label={t("mobileSettings.household.currency")}
            options={lists.currencies}
            value={draft.currency}
            onChange={(currency) => patch({ currency })}
            searchable
          />
          <PickerRow
            label={t("mobileSettings.household.timezone")}
            options={lists.timezones}
            value={draft.timezone}
            onChange={(timezone) => patch({ timezone })}
            searchable
          />
          <PickerRow
            label={t("mobileSettings.household.fyStart")}
            options={lists.months}
            value={String(draft.fyStartMonth)}
            onChange={(m) => patch({ fyStartMonth: Number(m) })}
          />
          <PickerRow
            label={t("mobileSettings.household.weekStart")}
            options={lists.weekStarts}
            value={draft.weekStart}
            onChange={(w) => patch({ weekStart: w as HouseholdDraft["weekStart"] })}
            last
          />
        </SettingsGroup>
      ) : null}

      {error ? (
        <Text accessibilityRole="alert" className="font-sans text-small text-danger">
          {error}
        </Text>
      ) : null}
      <Button
        label={t("mobileOnboarding.household.create")}
        onPress={submit}
        disabled={!ready}
        loading={busy}
      />
      <Button
        variant="secondary"
        label={t("mobileOnboarding.household.haveCode")}
        onPress={() => router.push("/(onboarding)/join")}
      />
      <Button variant="ghost" label={t("mobile.auth.signOut")} onPress={signOut} />
    </Screen>
  );
}
