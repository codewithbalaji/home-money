import { listCategories, listWallets } from "@home-money/backend/api";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { AddButton } from "@/components/shell/add-button";
import { MemberFilter } from "@/components/shell/member-filter";
import { PageHeader } from "@/components/shell/page-header";
import { PeriodPicker } from "@/components/shell/period-picker";
import { ExportButton } from "@/components/transactions/export-button";
import { TransactionFilters } from "@/components/transactions/filters";
import { TransactionsTableLazy } from "@/components/transactions/table-lazy";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getMembers, loadPageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";
import { fetchTxnPage, filterFromParams } from "@/lib/transactions";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function List({ searchParams }: { searchParams: SearchParams }) {
  const ctx = await loadPageContext(searchParams);
  const t = await getTranslations("webTransactions");
  const filter = filterFromParams({
    range: ctx.range,
    member: ctx.memberId,
    category: ctx.params.category,
    wallet: ctx.params.wallet,
    kind: ctx.params.kind,
    q: ctx.params.q,
  });
  const initial = await fetchTxnPage(await getSupabase(), filter);
  return (
    <Card>
      {initial.items.length === 0 &&
      !ctx.params.q &&
      !ctx.params.category &&
      !ctx.params.wallet &&
      !ctx.params.kind ? (
        <EmptyState message={t("empty")} />
      ) : (
        <TransactionsTableLazy initial={initial} filter={filter} />
      )}
    </Card>
  );
}

export default async function TransactionsPage({ searchParams }: { searchParams: SearchParams }) {
  const client = await getSupabase();
  const [t, members, categories, wallets, params] = await Promise.all([
    getTranslations("webTransactions"),
    getMembers(),
    listCategories(client),
    listWallets(client),
    searchParams,
  ]);
  const key = JSON.stringify(params);
  return (
    <>
      <PageHeader
        title={t("title")}
        memberFilter={
          <MemberFilter members={members.map((m) => ({ id: m.id, name: m.displayName }))} />
        }
        periodPicker={<PeriodPicker />}
        actions={<ExportButton />}
        add={<AddButton />}
      />
      <TransactionFilters
        options={{
          categories: categories.map((c) => ({ id: c.id, name: c.name })),
          wallets: wallets.map((w) => ({ id: w.id, name: w.name })),
        }}
      />
      <Suspense
        key={key}
        fallback={
          <Card aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </Card>
        }
      >
        <List searchParams={searchParams} />
      </Suspense>
    </>
  );
}
