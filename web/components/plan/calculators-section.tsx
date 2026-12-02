import { cashflowSeries } from "@home-money/backend/api";
import { incomeStats } from "@home-money/backend/finance";
import { getTranslations } from "next-intl/server";

import { CalculatorsLazy } from "@/components/plan/calculators-lazy";
import { getDebts } from "@/components/plan/data";
import { SectionCard } from "@/components/settings/form-bits";
import { monthStart } from "@/lib/format";
import type { PageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";

/** Prefills the calculators from the household's own numbers: last 6 full months + open loans. */
export async function CalculatorsSection({ ctx }: { ctx: PageContext }) {
  const t = await getTranslations("webPlan");
  try {
    const thisMonth = monthStart(ctx.today);
    const [months, debts] = await Promise.all([
      cashflowSeries(await getSupabase(), {
        from: monthStart(thisMonth, -6),
        to: monthStart(thisMonth, -1),
        cycleStartDay: 1,
      }),
      getDebts(),
    ]);
    const withIncome = months.filter((m) => m.incomeMinor > 0n);
    const income = incomeStats(withIncome.map((m) => m.incomeMinor));
    const fixed = incomeStats(months.map((m) => m.fixedExpenseMinor));
    const open = debts.filter((d) => d.status !== "closed");
    return (
      <CalculatorsLazy
        today={ctx.today}
        defaults={{
          monthsOfIncome: income.count,
          incomeMinor: income.average,
          fixedMinor: fixed.average,
          debtPlanMinor: open.reduce((s, d) => s + (d.emiMinor ?? 0n), 0n),
        }}
        debts={open.map((d) => ({
          id: d.debtId,
          name: d.name,
          outstandingMinor: d.outstandingMinor,
          rateBps: d.interestRateBps,
          emiMinor: d.emiMinor,
          monthsLeft: d.remainingMonths ?? d.tenureMonths,
        }))}
      />
    );
  } catch {
    return (
      <SectionCard title={t("calc.title")}>
        <p role="alert" className="text-small text-text-muted">
          {t("loadFailed")}
        </p>
      </SectionCard>
    );
  }
}
