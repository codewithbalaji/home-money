import {
  debtOutstandingSeries,
  debtProgress,
  listAssets,
  listBills,
  listDebtPayments,
  listWallets,
} from "@home-money/backend/api";
import { daysUntil, formatDate, todayIn } from "@home-money/backend/dates";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import { AmountText } from "@/components/amount-text";
import { DueBadge } from "@/components/due-badge";
import { EmptyState } from "@/components/empty-state";
import { EditLoanButton, RecordPaymentButton } from "@/components/loans/loan-buttons";
import { ProgressBar } from "@/components/loans/loan-card";
import { OutstandingChartLazy } from "@/components/loans/outstanding-chart-lazy";
import { WhatIfPanel } from "@/components/loans/what-if-panel";
import { PageHeader } from "@/components/shell/page-header";
import { StatBlock } from "@/components/stat-block";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { monthLabel, monthStart } from "@/lib/format";
import { prefsFromContext } from "@/lib/prefs";
import { getAppContext, getSupabase } from "@/lib/session";

/** Keyboard-focusable scroll area so a wide table stays usable on phones. */
function ScrollTable({ label, children }: { label: string; children: ReactNode }) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable region must be focusable
    <section aria-label={label} tabIndex={0} className="w-full overflow-x-auto">
      <table className="w-full caption-bottom text-small tabular-nums">{children}</table>
    </section>
  );
}

type Params = Promise<{ id: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Detail({ id }: { id: string }) {
  const [client, ctx, t] = await Promise.all([
    getSupabase(),
    getAppContext(),
    getTranslations("webLoans"),
  ]);
  const prefs = prefsFromContext(ctx.my);
  const today = todayIn(prefs.timezone);
  const [all, payments, wallets, assetRows, bills, series] = await Promise.all([
    debtProgress(client),
    listDebtPayments(client, id, 200),
    listWallets(client),
    listAssets(client),
    listBills(client),
    debtOutstandingSeries(client, { from: monthStart(today, -60), to: today }),
  ]);
  const loan = all.find((l) => l.debtId === id);
  if (!loan) notFound();
  const d = (iso: string) =>
    formatDate(iso, {
      date_format: prefs.date_format,
      timezone: prefs.timezone,
      locale: prefs.locale,
    });
  const assets = assetRows.map((a) => ({ id: a.id, name: a.name }));
  const walletList = wallets.filter((w) => !w.isArchived).map((w) => ({ id: w.id, name: w.name }));
  const walletName = new Map(wallets.map((w) => [w.id, w.name]));
  const closed = loan.status === "closed";
  const nextDueOn = bills.find((b) => b.debtId === id)?.nextDueOn ?? loan.dueOn;
  const points = series
    .filter((p) => p.debtId === id)
    .map((p) => ({ label: monthLabel(p.month), outstanding: Number(p.outstandingMinor) }));
  const rate =
    loan.interestRateBps && loan.interestRateBps > 0
      ? t("ratePerYear", { rate: loan.interestRateBps / 100 })
      : t("interestFree");

  return (
    <>
      <PageHeader
        title={loan.name}
        actions={<EditLoanButton loan={loan} assets={assets} today={today} variant="text" />}
        add={
          closed ? undefined : (
            <RecordPaymentButton
              loan={loan}
              wallets={walletList}
              today={today}
              defaultWalletId={ctx.my?.preferences?.default_wallet_id ?? ""}
            />
          )
        }
      />
      <div className="flex flex-col gap-4">
        <Link
          href="/loans"
          className="inline-flex w-fit items-center gap-1 text-small text-primary underline-offset-4 hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.75} />
          {t("back")}
        </Link>
        <Card>
          <div className="flex flex-wrap items-center gap-2 text-small text-text-muted">
            <Badge>{t(`kinds.${loan.kind}`)}</Badge>
            {closed ? <Badge>{t("closed")}</Badge> : null}
            {loan.lender ? <span>{loan.lender}</span> : null}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatBlock
              label={t("outstanding")}
              value={<AmountText minor={loan.outstandingMinor} size="stat" />}
            />
            <StatBlock
              label={t("paidSoFar")}
              value={<AmountText minor={loan.paidMinor} size="stat" />}
            />
            <StatBlock
              label={t("interestPaid")}
              value={<AmountText minor={loan.interestPaidTotalMinor} size="stat" />}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <ProgressBar pct={loan.paidPct} label={t("paidLabel", { name: loan.name })} />
            <p className="text-small text-text-muted">{t("paidOf", { pct: loan.paidPct })}</p>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-small sm:grid-cols-4">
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
            <div>
              <dt className="text-text-muted">{t("estPayoff")}</dt>
              <dd className="font-medium">
                {loan.estPayoffOn ? monthLabel(loan.estPayoffOn) : t("none")}
              </dd>
            </div>
            <div>
              <dt className="text-text-muted">{t("started")}</dt>
              <dd className="font-medium">{d(loan.startOn)}</dd>
            </div>
            {!closed && nextDueOn ? (
              <div className="col-span-2 sm:col-span-4 flex flex-wrap items-center gap-2">
                <dt className="text-text-muted">{t("nextDue")}</dt>
                <dd className="flex items-center gap-2 font-medium">
                  {d(nextDueOn)}
                  <DueBadge days={daysUntil(nextDueOn, today)} />
                </dd>
              </div>
            ) : null}
            {!closed && loan.auctionOn ? (
              <div className="col-span-2 sm:col-span-4 flex flex-wrap items-center gap-2">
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

        {closed ? null : (
          <Card aria-labelledby="whatif-title" role="region">
            <h2 id="whatif-title" className="text-section font-semibold">
              {t("whatIf.title")}
            </h2>
            <WhatIfPanel
              outstandingMinor={loan.outstandingMinor}
              rateBps={loan.interestRateBps}
              emiMinor={loan.emiMinor}
              today={today}
            />
          </Card>
        )}

        <Card aria-labelledby="chart-title" role="region">
          <h2 id="chart-title" className="text-section font-semibold">
            {t("chartTitle")}
          </h2>
          {points.length < 2 ? (
            <EmptyState message={t("chartEmpty")} />
          ) : (
            <>
              <OutstandingChartLazy data={points} />
              <details className="text-small">
                <summary className="w-fit cursor-pointer text-primary underline-offset-4 hover:underline">
                  {t("showTable")}
                </summary>
                <ScrollTable label={t("tableOf", { title: t("chartTitle") })}>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col">{t("month")}</TableHead>
                      <TableHead scope="col" className="text-right">
                        {t("outstanding")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {series
                      .filter((p) => p.debtId === id)
                      .map((p) => (
                        <TableRow key={p.month}>
                          <TableCell>{monthLabel(p.month)}</TableCell>
                          <TableCell className="text-right">
                            <AmountText minor={p.outstandingMinor} size="sm" />
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </ScrollTable>
              </details>
            </>
          )}
        </Card>

        <Card aria-labelledby="payments-title" role="region">
          <h2 id="payments-title" className="text-section font-semibold">
            {t("paymentsTitle")}
          </h2>
          {payments.length === 0 ? (
            <EmptyState message={t("paymentsEmpty")} />
          ) : (
            <ScrollTable label={t("tableOf", { title: t("paymentsTitle") })}>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t("payment.date")}</TableHead>
                  <TableHead scope="col" className="text-right">
                    {t("payment.amount")}
                  </TableHead>
                  <TableHead scope="col" className="text-right">
                    {t("payment.principal")}
                  </TableHead>
                  <TableHead scope="col" className="text-right">
                    {t("payment.interest")}
                  </TableHead>
                  <TableHead scope="col" className="hidden sm:table-cell">
                    {t("payment.wallet")}
                  </TableHead>
                  <TableHead scope="col" className="hidden sm:table-cell">
                    {t("payment.note")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((p) => (
                  <TableRow key={p.transactionId}>
                    <TableCell className="whitespace-nowrap">{d(p.occurredOn)}</TableCell>
                    <TableCell className="text-right">
                      <AmountText minor={p.amountMinor} size="sm" />
                    </TableCell>
                    <TableCell className="text-right">
                      <AmountText minor={p.principalMinor} size="sm" />
                    </TableCell>
                    <TableCell className="text-right">
                      <AmountText minor={p.interestMinor} size="sm" />
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {walletName.get(p.walletId) ?? ""}
                    </TableCell>
                    <TableCell className="hidden text-text-muted sm:table-cell">
                      {p.note ?? ""}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </ScrollTable>
          )}
        </Card>
      </div>
    </>
  );
}

export default async function LoanPage({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return (
    <Suspense
      fallback={
        <Card aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </Card>
      }
    >
      <Detail id={id} />
    </Suspense>
  );
}
