import { debtProgress } from "@home-money/backend/api";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { DueBadge } from "@/components/due-badge";
import { EmptyState } from "@/components/empty-state";
import { Block, BlockError } from "@/components/overview/block";
import { openLoans } from "@/components/overview/map";
import { getSupabase } from "@/lib/session";

/** Progress per debt with an auction warning for gold loans. One RPC. */
export async function Loans() {
  const t = await getTranslations("webOverview2");
  let rows: Awaited<ReturnType<typeof debtProgress>>;
  try {
    rows = openLoans(await debtProgress(await getSupabase()));
  } catch {
    return <BlockError title={t("loansTitle")} />;
  }
  return (
    <Block title={t("loansTitle")} link={{ href: "/loans", label: t("viewLoans") }}>
      {rows.length === 0 ? (
        <EmptyState message={t("loansEmpty")} />
      ) : (
        <ul aria-label={t("loansTitle")} className="flex flex-col gap-4">
          {rows.slice(0, 5).map((d) => (
            <li key={d.debtId} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate font-medium">{d.name}</span>
                <AmountText minor={d.outstandingMinor} size="md" />
              </div>
              <div
                role="progressbar"
                aria-label={d.name}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(d.paidPct)}
                className="h-2 rounded-sm bg-muted"
              >
                <div
                  className="h-2 rounded-sm bg-primary"
                  style={{ width: `${Math.min(100, Math.max(2, d.paidPct))}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-small text-text-muted">
                <span>{t("paidPct", { pct: Math.round(d.paidPct) })}</span>
                {d.daysToAuction !== null ? (
                  <DueBadge days={d.daysToAuction} kind="auction" />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Block>
  );
}
