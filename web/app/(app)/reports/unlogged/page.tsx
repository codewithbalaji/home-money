import { balanceCheckGaps, periodSummary } from "@home-money/backend/api";
import { currencyDecimals } from "@home-money/backend/money";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { EmptyState } from "@/components/empty-state";
import { DateText } from "@/components/reports/date-text";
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
import { unexplainedPct, unexplainedTotal, unloggedCsv } from "@/lib/reports-data";
import { getSupabase } from "@/lib/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function UnloggedReportPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("webReports2");
  return (
    <ReportPage title={t("unloggedTitle")} member>
      <Body searchParams={searchParams} />
    </ReportPage>
  );
}

async function Body({ searchParams }: { searchParams: SearchParams }) {
  const [t, ctx] = await Promise.all([
    getTranslations("webReports2"),
    loadPageContext(searchParams),
  ]);
  const client = await getSupabase();
  const f = {
    from: ctx.range.start,
    to: ctx.range.end,
    memberIds: ctx.memberId ? [ctx.memberId] : undefined,
  };
  const [rows, summary] = await Promise.all([
    balanceCheckGaps(client, f),
    periodSummary(client, f),
  ]);
  const decimals = currencyDecimals(ctx.currency);
  const unexplained = unexplainedTotal(rows);
  const pct = unexplainedPct(unexplained, summary.incomeMinor);
  const csv = unloggedCsv(
    rows,
    {
      wallet: t("wallet"),
      date: t("checkDate"),
      expected: t("expected"),
      actual: t("actual"),
      gap: t("gap"),
    },
    decimals,
  );

  return (
    <>
      <p className="text-small text-text-muted">{t("unloggedNote")}</p>
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatBlock
            label={t("unexplained")}
            value={<AmountText minor={unexplained} kind="expense" size="stat" compact />}
          />
          <StatBlock
            label={t("ofIncome")}
            value={
              <span className="text-stat font-semibold tabular-nums">
                {pct === null ? "-" : `${pct}%`}
              </span>
            }
          />
          <StatBlock
            label={t("checksCount")}
            value={<span className="text-stat font-semibold tabular-nums">{rows.length}</span>}
          />
        </div>
      </Card>
      {rows.length === 0 ? (
        <Card>
          <EmptyState message={t("unloggedNoData")} />
        </Card>
      ) : (
        <TableCard csv={csv} filename={`unlogged-${ctx.range.start}_${ctx.range.end}.csv`}>
          <Table aria-label={t("tableLabel")}>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">{t("wallet")}</TableHead>
                <TableHead scope="col">{t("checkDate")}</TableHead>
                <TableHead scope="col" className="text-right">
                  {t("expected")}
                </TableHead>
                <TableHead scope="col" className="text-right">
                  {t("actual")}
                </TableHead>
                <TableHead scope="col" className="text-right">
                  {t("gap")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.checkId} className="h-11">
                  <TableCell className="font-medium">
                    <Link
                      href={withQuery("/transactions", {
                        wallet: r.walletId,
                        period: r.checkedOn,
                        member: ctx.memberId,
                      })}
                      className="hover:underline"
                    >
                      {r.walletName}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <DateText iso={r.checkedOn} />
                  </TableCell>
                  <TableCell className="text-right">
                    <AmountText minor={r.expectedMinor} className="justify-end" />
                  </TableCell>
                  <TableCell className="text-right">
                    <AmountText minor={r.actualMinor} className="justify-end" />
                  </TableCell>
                  <TableCell className="text-right">
                    {r.gapMinor === 0n ? (
                      t("gapNone")
                    ) : (
                      <span className="inline-flex items-center justify-end gap-1">
                        <AmountText
                          minor={r.gapMinor < 0n ? -r.gapMinor : r.gapMinor}
                          kind={r.gapMinor > 0n ? "expense" : undefined}
                        />
                        <span className="text-text-muted">
                          {r.gapMinor > 0n ? t("gapMissing") : t("gapExtra")}
                        </span>
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
    </>
  );
}
