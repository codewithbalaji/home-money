import { budgetVsActual } from "@home-money/backend/api";
import { currencyDecimals } from "@home-money/backend/money";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { EmptyState } from "@/components/empty-state";
import { ProgressBar } from "@/components/reports/progress-bar";
import { ReportPage } from "@/components/reports/report-page";
import { TableCard } from "@/components/reports/table-card";
import { StatBlock } from "@/components/stat-block";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { withQuery } from "@/lib/format";
import { loadPageContext } from "@/lib/page-context";
import { type BudgetState, budgetState, budgetsCsv } from "@/lib/reports-data";
import { getSupabase } from "@/lib/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const TONE = { ok: "primary", warning: "warning", over: "danger" } as const;

export default async function BudgetsReportPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("webReports2");
  return (
    <ReportPage title={t("budgetsTitle")}>
      <Body searchParams={searchParams} />
    </ReportPage>
  );
}

async function Body({ searchParams }: { searchParams: SearchParams }) {
  const [t, ctx] = await Promise.all([
    getTranslations("webReports2"),
    loadPageContext(searchParams),
  ]);
  const rows = await budgetVsActual(await getSupabase(), {
    from: ctx.range.start,
    to: ctx.range.end,
  });
  const decimals = currencyDecimals(ctx.currency);
  const limit = rows.reduce((s, r) => s + r.limitMinor, 0n);
  const actual = rows.reduce((s, r) => s + r.actualMinor, 0n);
  const over = rows.filter((r) => budgetState(r.pctUsed) === "over").length;
  const csv = budgetsCsv(
    rows,
    {
      category: t("category"),
      budget: t("budget"),
      actual: t("budgetActual"),
      left: t("left"),
      used: t("usedPct"),
    },
    decimals,
  );
  const stateText = (s: BudgetState) =>
    s === "over" ? t("stateOver") : s === "warning" ? t("stateWarning") : t("stateOk");

  return (
    <>
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatBlock
            label={t("budgetTotal")}
            value={<AmountText minor={limit} size="stat" compact />}
          />
          <StatBlock
            label={t("budgetSpent")}
            value={<AmountText minor={actual} kind="expense" size="stat" compact />}
          />
          <StatBlock
            label={t("budgetOver")}
            value={<span className="text-stat font-semibold tabular-nums">{over}</span>}
          />
        </div>
      </Card>
      {rows.length === 0 ? (
        <Card>
          <EmptyState message={t("budgetsNoData")} />
        </Card>
      ) : (
        <TableCard csv={csv} filename={`budgets-${ctx.range.start}_${ctx.range.end}.csv`}>
          <Table aria-label={t("tableLabel")}>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">{t("category")}</TableHead>
                <TableHead scope="col" className="text-right">
                  {t("budget")}
                </TableHead>
                <TableHead scope="col" className="text-right">
                  {t("budgetActual")}
                </TableHead>
                <TableHead scope="col" className="text-right">
                  {t("left")}
                </TableHead>
                <TableHead scope="col">{t("usedPct")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const s = budgetState(r.pctUsed);
                return (
                  <TableRow key={r.categoryId} className="h-11">
                    <TableCell className="font-medium">
                      <Link
                        href={withQuery("/transactions", {
                          period: ctx.range.start,
                          category: r.categoryId,
                          kind: "expense",
                        })}
                        aria-label={t("viewTransactions", { name: r.categoryName })}
                        className="hover:underline"
                      >
                        {r.categoryName}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right">
                      <AmountText minor={r.limitMinor} className="justify-end" />
                    </TableCell>
                    <TableCell className="text-right">
                      <AmountText minor={r.actualMinor} className="justify-end" />
                    </TableCell>
                    <TableCell className="text-right">
                      {r.remainingMinor < 0n ? (
                        <span className="text-danger">
                          {t("overBy")}
                          <AmountText minor={-r.remainingMinor} className="inline-flex" />
                        </span>
                      ) : (
                        <AmountText minor={r.remainingMinor} className="justify-end" />
                      )}
                    </TableCell>
                    <TableCell className="min-w-40">
                      <div className="flex flex-col gap-1">
                        <ProgressBar
                          pct={r.pctUsed}
                          tone={TONE[s]}
                          label={t("usedOf", { pct: Math.round(r.pctUsed) })}
                        />
                        <span
                          className={
                            s === "over"
                              ? "text-small text-danger"
                              : s === "warning"
                                ? "text-small text-warning"
                                : "text-small text-text-muted"
                          }
                        >
                          {t("usedOf", { pct: Math.round(r.pctUsed) })} · {stateText(s)}
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableCard>
      )}
    </>
  );
}
