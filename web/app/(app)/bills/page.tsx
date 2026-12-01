import { listBills, listCategories, listDebts, listWallets } from "@home-money/backend/api";
import { todayIn } from "@home-money/backend/dates";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { BillsBoard } from "@/components/bills/bills-board";
import { groupBills } from "@/components/bills/grouping";
import { PageHeader } from "@/components/shell/page-header";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { categoryColor } from "@/lib/category-color";
import { prefsFromContext } from "@/lib/prefs";
import { getAppContext, getSupabase } from "@/lib/session";

async function Bills() {
  const [client, ctx] = await Promise.all([getSupabase(), getAppContext()]);
  const prefs = prefsFromContext(ctx.my);
  const [bills, categories, wallets, debts] = await Promise.all([
    listBills(client, { includeInactive: true }),
    listCategories(client),
    listWallets(client),
    listDebts(client, { status: "active" }),
  ]);
  const today = todayIn(prefs.timezone);
  return (
    <BillsBoard
      groups={groupBills(bills, today)}
      categories={categories
        .filter((c) => c.kind === "expense" && !c.isArchived)
        .map((c) => ({ id: c.id, name: c.name, icon: c.icon, color: categoryColor(c.groupKey) }))}
      wallets={wallets.filter((w) => !w.isArchived).map((w) => ({ id: w.id, name: w.name }))}
      debts={debts.map((d) => ({
        id: d.id,
        name: d.name,
        outstandingMinor: d.outstandingMinor,
        rateBps: d.interestRateBps,
      }))}
      today={today}
      defaultWalletId={ctx.my?.preferences?.default_wallet_id ?? ""}
    />
  );
}

export default async function BillsPage() {
  const t = await getTranslations("webBills");
  return (
    <>
      <PageHeader title={t("title")} />
      <Suspense
        fallback={
          <Card aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </Card>
        }
      >
        <Bills />
      </Suspense>
    </>
  );
}
