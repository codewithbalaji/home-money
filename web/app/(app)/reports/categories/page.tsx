import { type CategoryTotal, categoryBreakdown } from "@home-money/backend/api";
import { currencyDecimals } from "@home-money/backend/money";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { CategoryIcon } from "@/components/category-icon";
import { CategoryBarChartLazy } from "@/components/charts/charts-lazy";
import { EmptyState } from "@/components/empty-state";
import { ChangeCell } from "@/components/reports/change-cell";
import { CompareToggle } from "@/components/reports/compare-toggle";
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
import { categoryColor } from "@/lib/category-color";
import { plainAmount } from "@/lib/csv";
import { withQuery } from "@/lib/format";
import { getMembers, loadPageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function CategoriesReportPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const compare = sp.compare !== "0";
  const [t, ctx, members] = await Promise.all([
    getTranslations("webReports"),
    loadPageContext(searchParams),
    getMembers(),
  ]);
  const client = await getSupabase();
  const memberIds = ctx.memberId ? [ctx.memberId] : undefined;
  const [cur, prev] = await Promise.all([
    categoryBreakdown(client, { from: ctx.range.start, to: ctx.range.end, memberIds }),
    compare
      ? categoryBreakdown(client, { from: ctx.prevRange.start, to: ctx.prevRange.end, memberIds })
      : Promise.resolve([] as CategoryTotal[]),
  ]);
  const rows = cur
    .filter((r) => r.kind === "expense")
    .sort((a, b) => Number(b.amountMinor - a.amountMinor));
  const prevById = new Map(
    prev.filter((r) => r.kind === "expense").map((r) => [r.categoryId, r.amountMinor]),
  );
  const total = rows.reduce((s, r) => s + r.amountMinor, 0n);
  const decimals = currencyDecimals(ctx.currency);
  const [top] = rows;

  const csvHeader = [
    t("category"),
    t("amount"),
    t("share"),
    ...(compare ? [t("lastPeriod"), t("change")] : []),
  ];
  const csvRows = rows.map((r) => {
    const p = prevById.get(r.categoryId) ?? null;
    const pct =
      p && p > 0n ? Math.round(((Number(r.amountMinor) - Number(p)) / Number(p)) * 100) : null;
    return [
      r.name,
      plainAmount(r.amountMinor, decimals),
      r.sharePct.toFixed(1),
      ...(compare ? [plainAmount(p ?? 0n, decimals), pct === null ? "" : String(pct)] : []),
    ];
  });

  const base = { period: ctx.range.start, member: ctx.memberId };

  return (
    <>
      <PageHeader
        title={t("categoriesTitle")}
        memberFilter={
          <MemberFilter members={members.map((m) => ({ id: m.id, name: m.displayName }))} />
        }
        periodPicker={<PeriodPicker />}
        actions={
          <CsvButton
            filename={`spending-by-category-${ctx.range.start}_${ctx.range.end}.csv`}
            header={csvHeader}
            rows={csvRows}
            textCols={[0]}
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
        <Card>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatBlock
              label={t("totalSpent")}
              value={<AmountText minor={total} kind="expense" size="stat" compact />}
            />
            <StatBlock
              label={t("topCategory")}
              value={<span className="text-stat font-semibold">{top?.name ?? "-"}</span>}
            />
            <StatBlock
              label={t("categoryCount")}
              value={<span className="text-stat font-semibold tabular-nums">{rows.length}</span>}
            />
          </div>
        </Card>
        {rows.length === 0 ? (
          <Card>
            <EmptyState message={t("noData")} />
          </Card>
        ) : (
          <>
            <Card>
              <CategoryBarChartLazy
                data={rows
                  .slice(0, 10)
                  .map((r) => ({ name: r.name, value: Number(r.amountMinor) }))}
              />
            </Card>
            <Card>
              <div className="flex justify-end">
                <CompareToggle />
              </div>
              <Table aria-label={t("tableLabel")}>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">{t("category")}</TableHead>
                    <TableHead scope="col" className="text-right">
                      {t("amount")}
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      {t("share")}
                    </TableHead>
                    {compare ? (
                      <>
                        <TableHead scope="col" className="text-right">
                          {t("lastPeriod")}
                        </TableHead>
                        <TableHead scope="col" className="text-right">
                          {t("change")}
                        </TableHead>
                      </>
                    ) : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => {
                    const p = prevById.get(r.categoryId) ?? null;
                    return (
                      <TableRow key={r.categoryId} className="h-11">
                        <TableCell>
                          <Link
                            href={withQuery("/transactions", {
                              ...base,
                              category: r.categoryId,
                              kind: "expense",
                            })}
                            aria-label={t("viewTransactions", { name: r.name })}
                            className="flex items-center gap-2 font-medium hover:underline"
                          >
                            <CategoryIcon name={r.icon} color={categoryColor(r.groupKey)} />
                            {r.name}
                          </Link>
                        </TableCell>
                        <TableCell className="text-right">
                          <AmountText minor={r.amountMinor} className="justify-end" />
                        </TableCell>
                        <TableCell className="text-right">{r.sharePct.toFixed(1)}%</TableCell>
                        {compare ? (
                          <>
                            <TableCell className="text-right">
                              {p === null ? "-" : <AmountText minor={p} className="justify-end" />}
                            </TableCell>
                            <TableCell className="text-right">
                              <ChangeCell cur={r.amountMinor} prev={p} />
                            </TableCell>
                          </>
                        ) : null}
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
