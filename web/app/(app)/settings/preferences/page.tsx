import { listWallets } from "@home-money/backend/api";
import { getPreset } from "@home-money/backend/locale";
import { getTranslations } from "next-intl/server";
import {
  DATE_FORMAT_TO_DB,
  NUMBER_SYSTEM_TO_DB,
  TIME_FORMAT_TO_DB,
} from "@/components/settings/mappers";
import { PreferencesForm } from "@/components/settings/preferences-form";
import { apiClient, requireContext } from "@/components/settings/server";
import { PageHeader } from "@/components/shell/page-header";

export default async function PreferencesPage() {
  const [ctx, t] = await Promise.all([requireContext(), getTranslations("webSettings")]);
  const wallets = (await listWallets(await apiClient())).filter(
    (w) => w.memberId === ctx.member.id || w.memberId === null,
  );
  const p = ctx.preferences;
  const preset = getPreset(ctx.household.country_code);
  return (
    <>
      <PageHeader title={t("nav.preferences")} />
      <PreferencesForm
        timezone={ctx.household.timezone}
        region={(p?.locale ?? ctx.household.locale).split(/[-_]/)[1] ?? "IN"}
        wallets={wallets.map((w) => ({ id: w.id, name: w.name }))}
        initial={{
          language: (p?.locale ?? ctx.household.locale).toLowerCase().startsWith("ta")
            ? "ta"
            : "en",
          dateFormat: p?.date_format ?? DATE_FORMAT_TO_DB[preset.date_format],
          timeFormat: p?.time_format ?? TIME_FORMAT_TO_DB[preset.time_format],
          numberSystem: p?.number_system ?? NUMBER_SYSTEM_TO_DB[preset.number_system],
          compactAmounts: p?.compact_amounts ?? true,
          theme: p?.theme ?? "system",
          hideAmounts: p?.hide_amounts ?? false,
          defaultWalletId: p?.default_wallet_id ?? "",
          defaultPaymentMethod: p?.default_payment_method ?? "upi",
        }}
      />
    </>
  );
}
