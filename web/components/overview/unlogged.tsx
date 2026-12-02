import { balanceCheckGaps } from "@home-money/backend/api";
import { addDays } from "@home-money/backend/dates";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactElement } from "react";
import { AmountText } from "@/components/amount-text";
import { EmptyState } from "@/components/empty-state";
import { Block, BlockError } from "@/components/overview/block";
import { DateText } from "@/components/overview/date-text";
import { latestGap } from "@/components/overview/map";
import { buttonVariants } from "@/components/ui/button";
import type { PageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";

/** Gap from the latest balance check -> Unlogged money report. One RPC. */
export async function Unlogged({ ctx }: { ctx: PageContext }): Promise<ReactElement> {
  const t = await getTranslations("webOverview2");
  let checks: Awaited<ReturnType<typeof balanceCheckGaps>>;
  try {
    checks = await balanceCheckGaps(await getSupabase(), {
      from: addDays(ctx.today, -365),
      to: ctx.today,
    });
  } catch {
    return <BlockError title={t("unloggedTitle")} />;
  }
  const c = latestGap(checks);
  return (
    <Block title={t("unloggedTitle")} link={{ href: "/reports/unlogged", label: t("viewReport") }}>
      {c === null ? (
        <EmptyState
          message={t("unloggedEmpty")}
          action={
            <Link href="/settings/wallets" className={buttonVariants({ variant: "outline" })}>
              {t("checkBalance")}
            </Link>
          }
        />
      ) : c.gapMinor > 0n ? (
        <div className="flex flex-col gap-1">
          <AmountText minor={c.gapMinor} size="stat" compact />
          <p className="text-small text-text-muted">
            {t("unloggedGap", { wallet: c.walletName })} <DateText iso={c.checkedOn} />
            {c.resolution === "adjusted" ? ` ${t("booked")}` : ""}
          </p>
        </div>
      ) : (
        <p className="text-base text-text-muted">
          {c.gapMinor === 0n
            ? t("unloggedMatched", { wallet: c.walletName })
            : t("unloggedExtra", { wallet: c.walletName })}{" "}
          <DateText iso={c.checkedOn} />
        </p>
      )}
    </Block>
  );
}
