import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/empty-state";
import { Block, BlockError } from "@/components/overview/block";
import { TransactionRow } from "@/components/transaction-row";
import { categoryColor } from "@/lib/category-color";
import { withQuery } from "@/lib/format";
import type { PageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";
import { fetchTxnPage, type TxnPage } from "@/lib/transactions";

/** The 8 latest entries -> Transactions. One query (embedded names). */
export async function Recent({ ctx }: { ctx: PageContext }) {
  const t = await getTranslations("webOverview");
  const tt = await getTranslations("webTransactions");
  let page: TxnPage;
  try {
    page = await fetchTxnPage(await getSupabase(), { memberId: ctx.memberId }, null, 8);
  } catch {
    return <BlockError title={t("recent")} />;
  }
  return (
    <Block
      title={t("recent")}
      link={{
        href: withQuery("/transactions", { member: ctx.memberId }),
        label: t("viewAll"),
      }}
    >
      {page.items.length === 0 ? (
        <EmptyState message={t("noRecent")} />
      ) : (
        <ul className="divide-y divide-border">
          {page.items.map((r) => (
            <li key={r.id}>
              <TransactionRow
                categoryName={
                  r.kind === "transfer"
                    ? tt("transferTo", { from: r.walletName ?? "", to: r.toWalletName ?? "" })
                    : (r.categoryName ?? tt("uncategorised"))
                }
                categoryIcon={r.kind === "transfer" ? "wallet" : r.categoryIcon}
                categoryColor={categoryColor(r.categoryGroup)}
                note={r.note}
                memberName={r.memberName}
                memberEmoji={r.memberEmoji}
                walletName={r.walletName}
                amountMinor={r.amountMinor}
                kind={r.kind}
              />
            </li>
          ))}
        </ul>
      )}
    </Block>
  );
}
