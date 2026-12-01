import { debtProgress, listAssets, listBills } from "@home-money/backend/api";
import { todayIn } from "@home-money/backend/dates";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AmountText } from "@/components/amount-text";
import { EmptyState } from "@/components/empty-state";
import { AddLoanButton } from "@/components/loans/loan-buttons";
import { LoanCard } from "@/components/loans/loan-card";
import { PageHeader } from "@/components/shell/page-header";
import { StatBlock } from "@/components/stat-block";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { prefsFromContext } from "@/lib/prefs";
import { getAppContext, getSupabase } from "@/lib/session";

async function Loans() {
  const [client, ctx, t] = await Promise.all([
    getSupabase(),
    getAppContext(),
    getTranslations("webLoans"),
  ]);
  const prefs = prefsFromContext(ctx.my);
  const [loans, bills, assetRows] = await Promise.all([
    debtProgress(client),
    listBills(client),
    listAssets(client),
  ]);
  const today = todayIn(prefs.timezone);
  const assets = assetRows.map((a) => ({ id: a.id, name: a.name }));
  const active = loans.filter((l) => l.status === "active");
  const totalOutstanding = active.reduce((s, l) => s + l.outstandingMinor, 0n);
  const totalEmi = active.reduce((s, l) => s + (l.emiMinor ?? 0n), 0n);
  const nextBill = (debtId: string) => bills.find((b) => b.debtId === debtId)?.nextDueOn;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <AddLoanButton assets={assets} today={today} />
      </div>
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <StatBlock
            label={t("totalOutstanding")}
            value={<AmountText minor={totalOutstanding} size="stat" />}
          />
          <StatBlock label={t("monthlyEmis")} value={<AmountText minor={totalEmi} size="stat" />} />
        </div>
      </Card>
      {loans.length === 0 ? (
        <Card>
          <EmptyState message={t("empty")} />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {loans.map((l) => (
            <LoanCard
              key={l.debtId}
              loan={l}
              nextDueOn={nextBill(l.debtId) ?? l.dueOn}
              assets={assets}
              today={today}
              prefs={prefs}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default async function LoansPage() {
  const t = await getTranslations("webLoans");
  return (
    <>
      <PageHeader title={t("title")} />
      <Suspense
        fallback={
          <Card aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </Card>
        }
      >
        <Loans />
      </Suspense>
    </>
  );
}
