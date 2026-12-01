import { cashflowSeries } from "@home-money/backend/api";
import { currencyDecimals } from "@home-money/backend/money";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { InOutChartLazy } from "@/components/charts/charts-lazy";
import { EmptyState } from "@/components/empty-state";
import { CsvButton } from "@/components/reports/csv-button";
import { MemberFilter } from "@/components/shell/member-filter";
import { PageHeader } from "@/components/shell/page-header";
import { PeriodPicker } from "@/components/shell/period-picker";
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
import { plainAmount } from "@/lib/csv";
import { monthLabel, monthStart, withQuery } from "@/lib/format";
import { getMembers, loadPageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Saved % = net / in, whole percent; null when nothing came in. */
function savedPct(net: bigint, income: bigint): number | null {
  return income > 0n ? Math.round((Number(net) / Number(income)) * 100) : null;
}

export default async function CashFlowReportPage({ searchParams }: { searchParams: SearchParams }) {
  const [t, ctx, members] = await Promise.all([
    getTranslations("webReports"),
    loadPageContext(searchParams),
    getMembers(),
  ]);
  const months = await cashflowSeries(await getSupabase(), {
    from: monthStart(ctx.range.end, -11),
    to: ctx.range.end,
    memberIds: ctx.memberId ? [ctx.memberId] : undefined,
  });
  const decimals = currencyDecimals(ctx.currency);
  const totalIn = months.reduce((s, m) => s + m.incomeMinor, 0n);
  const totalOut = months.reduce((s, m) => s + m.expenseMinor, 0n);
  const overall = savedPct(totalIn - totalOut, totalIn);

  const csvHeader = [
    t("month"),
    t("in"),
    `${t("out")} (${t("fixed")})`,
    `${t("out")} (${t("everyday")})`,
    t("out"),
    t("net"),
    t("savedPct"),
  ];
  const csvRows = months.map((m) => [
    m.month.slice(0, 7),
    plainAmount(m.incomeMinor, decimals),
    plainAmount(m.fixedExpenseMinor, decimals),
    plainAmount(m.everydayExpenseMinor, decimals),
    plainAmount(m.expenseMinor, decimals),
    plainAmount(m.netMinor, decimals),
    String(savedPct(m.netMinor, m.incomeMinor) ?? ""),
  ]);

  return (
    <>
      <PageHeader
        title={t("cashFlowTitle")}
        memberFilter={
          <MemberFilter members={members.map((m) => ({ id: m.id, name: m.displayName }))} />
        }
        periodPicker={<PeriodPicker />}
        actions={
          <CsvButton
            filename={`cash-flow-${ctx.range.end}.csv`}
            header={csvHeader}
            rows={csvRows}
          />
        }
      />
      <div className="flex flex-col gap-4">
        <Link
          href="/reports"
          className="w-fit text-small text-primary underline-offset-4 hover:underline"
        >
          {t("back")}
        </Link>
        <p className="text-small text-text-muted">{t("cashFlowRange")}</p>
        <Card>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatBlock
              label={t("totalIn")}
              value={<AmountText minor={totalIn} kind="income" size="stat" compact />}
            />
            <StatBlock
              label={t("totalOut")}
              value={<AmountText minor={totalOut} kind="expense" size="stat" compact />}
            />
            <StatBlock
              label={t("avgSaved")}
              value={
                <span className="text-stat font-semibold tabular-nums">
                  {overall === null ? "-" : `${overall}%`}
                </span>
              }
            />
          </div>
        </Card>
        {months.length === 0 ? (
          <Card>
            <EmptyState message={t("cashFlowNoData")} />
          </Card>
        ) : (
          <>
            <Card>
              <InOutChartLazy
                height={320}
                data={months.map((m) => ({
                  label: monthLabel(m.month),
                  income: Number(m.incomeMinor),
                  expense: Number(m.expenseMinor),
                }))}
              />
            </Card>
            <Card>
              <Table aria-label={t("tableLabel")}>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">{t("month")}</TableHead>
                    <TableHead scope="col" className="text-right">
                      {t("in")}
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      {t("out")}
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      {t("fixed")}
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      {t("everyday")}
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      {t("net")}
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      {t("savedPct")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {months.map((m) => {
                    const pct = savedPct(m.netMinor, m.incomeMinor);
                    return (
                      <TableRow key={m.month} className="h-11">
                        <TableCell>
                          <Link
                            href={withQuery("/transactions", {
                              period: m.month,
                              member: ctx.memberId,
                            })}
                            className="font-medium hover:underline"
                          >
                            {monthLabel(m.month)}
                          </Link>
                        </TableCell>
                        <TableCell className="text-right">
                          <AmountText minor={m.incomeMinor} kind="income" className="justify-end" />
                        </TableCell>
                        <TableCell className="text-right">
                          <AmountText minor={m.expenseMinor} className="justify-end" />
                        </TableCell>
                        <TableCell className="text-right">
                          <AmountText minor={m.fixedExpenseMinor} className="justify-end" />
                        </TableCell>
                        <TableCell className="text-right">
                          <AmountText minor={m.everydayExpenseMinor} className="justify-end" />
                        </TableCell>
                        <TableCell className="text-right">
                          <AmountText
                            minor={m.netMinor < 0n ? -m.netMinor : m.netMinor}
                            kind={m.netMinor < 0n ? "expense" : undefined}
                            className="justify-end"
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          {pct === null ? "-" : `${pct}%`}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          </>
        )}
      </div>
    </>
  );
}
