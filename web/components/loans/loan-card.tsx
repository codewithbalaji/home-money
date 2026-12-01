import type { DebtProgress } from "@home-money/backend/api";
import { daysUntil, formatDate } from "@home-money/backend/dates";
import type { ResolvedPrefs } from "@home-money/backend/locale";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { DueBadge } from "@/components/due-badge";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EditLoanButton } from "./loan-buttons";

/** Thin bar, value shown as text beside it: never colour-only. */
export function ProgressBar({ pct, label }: { pct: number; label: string }) {
  const v = Math.max(0, Math.min(100, pct));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <div className="h-full rounded-full bg-primary" style={{ width: `${v}%` }} />
    </div>
  );
}

export interface LoanCardProps {
  loan: DebtProgress;
  /** Next installment / due date: the linked bill's, else the debt's own. */
  nextDueOn: string | null;
  assets: { id: string; name: string }[];
  today: string;
  prefs: ResolvedPrefs;
}

export async function LoanCard({ loan, nextDueOn, assets, today, prefs }: LoanCardProps) {
  const t = await getTranslations("webLoans");
  const tk = await getTranslations("webLoans.kinds");
  const d = (iso: string) =>
    formatDate(iso, {
      date_format: prefs.date_format,
      timezone: prefs.timezone,
      locale: prefs.locale,
    });
  const closed = loan.status === "closed";
  const rate =
    loan.interestRateBps && loan.interestRateBps > 0
      ? t("ratePerYear", { rate: loan.interestRateBps / 100 })
      : t("interestFree");
  return (
    <Card data-testid="loan-card" className={closed ? "opacity-80" : undefined}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-section font-semibold">
            <Link
              href={`/loans/${loan.debtId}`}
              className="underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              {loan.name}
            </Link>
          </h2>
          <p className="text-small text-text-muted">
            {tk(loan.kind)}
            {loan.lender ? ` · ${loan.lender}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {closed ? <Badge>{t("closed")}</Badge> : null}
          <EditLoanButton loan={loan} assets={assets} today={today} />
        </div>
      </div>
      <div>
        <p className="text-small text-text-muted">{t("outstanding")}</p>
        <AmountText minor={loan.outstandingMinor} size="stat" />
      </div>
      <div className="flex flex-col gap-1.5">
        <ProgressBar pct={loan.paidPct} label={t("paidLabel", { name: loan.name })} />
        <p className="text-small text-text-muted">{t("paidOf", { pct: loan.paidPct })}</p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-small">
        <div>
          <dt className="text-text-muted">{t("rate")}</dt>
          <dd className="font-medium">{rate}</dd>
        </div>
        <div>
          <dt className="text-text-muted">{t("emi")}</dt>
          <dd className="font-medium">
            {loan.emiMinor ? <AmountText minor={loan.emiMinor} size="sm" /> : t("none")}
          </dd>
        </div>
        {!closed && nextDueOn ? (
          <div className="col-span-2 flex flex-wrap items-center gap-2">
            <dt className="text-text-muted">{t("nextDue")}</dt>
            <dd className="flex items-center gap-2 font-medium">
              {d(nextDueOn)}
              <DueBadge days={daysUntil(nextDueOn, today)} />
            </dd>
          </div>
        ) : null}
        {!closed && loan.auctionOn ? (
          <div className="col-span-2 flex flex-wrap items-center gap-2">
            <dt className="text-text-muted">
              {loan.pledgedAssetName
                ? t("pledgedItem", { item: loan.pledgedAssetName })
                : t("auctionDate")}
            </dt>
            <dd className="flex items-center gap-2 font-medium">
              {d(loan.auctionOn)}
              <DueBadge days={daysUntil(loan.auctionOn, today)} kind="auction" />
            </dd>
          </div>
        ) : null}
      </dl>
    </Card>
  );
}
