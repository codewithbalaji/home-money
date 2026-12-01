import { listAssets } from "@home-money/backend/api";
import { goldRateFor } from "@home-money/backend/finance";
import { getTranslations } from "next-intl/server";

import { AssetsPanel } from "@/components/net-worth/assets-panel";
import { daysBetween } from "@/components/net-worth/gold";
import { GoldRateCard } from "@/components/net-worth/gold-rate-card";
import { SectionCard } from "@/components/settings/form-bits";
import { requireContext } from "@/components/settings/server";
import type { PageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";

/** Assets table + gold rate card. One query for assets; settings come with the cached context. */
export async function AssetsSection({ ctx }: { ctx: PageContext }) {
  const t = await getTranslations("webNetWorth");
  try {
    const [my, assets] = await Promise.all([requireContext(), listAssets(await getSupabase())]);
    const s = my.settings;
    const rate22 = goldRateFor(22, { rate22k: s.gold_rate_22k_minor_per_g });
    const rate24 = goldRateFor(24, { rate24k: s.gold_rate_24k_minor_per_g });
    return (
      <>
        <GoldRateCard
          isAdmin={my.member.role === "admin"}
          rate22Minor={s.gold_rate_22k_minor_per_g}
          rate24Minor={s.gold_rate_24k_minor_per_g}
          updatedDaysAgo={
            s.gold_rate_updated_on
              ? Math.max(0, daysBetween(s.gold_rate_updated_on, ctx.today))
              : null
          }
        />
        <AssetsPanel
          goldUnit={s.gold_unit}
          hasGoldRate={rate22 !== null || rate24 !== null}
          assets={assets.map((a) => ({
            id: a.id,
            kind: a.kind,
            name: a.name,
            valueMinor: a.valueMinor,
            goldGrams: a.goldGrams,
            goldPurity: a.goldPurity,
            status: a.status,
            valuedOn: a.valuedOn,
          }))}
        />
      </>
    );
  } catch {
    return (
      <SectionCard title={t("assetsTitle")}>
        <p role="alert" className="text-small text-text-muted">
          {t("loadFailed")}
        </p>
      </SectionCard>
    );
  }
}
