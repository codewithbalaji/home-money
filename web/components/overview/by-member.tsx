import { memberBreakdown } from "@home-money/backend/api";
import { getTranslations } from "next-intl/server";

import { AmountText } from "@/components/amount-text";
import { EmptyState } from "@/components/empty-state";
import { MemberAvatar } from "@/components/member-avatar";
import { Bars } from "@/components/overview/bars";
import { Block, BlockError } from "@/components/overview/block";
import type { PageContext } from "@/lib/page-context";
import { getSupabase } from "@/lib/session";

/** Spend per person. One RPC. */
export async function ByMember({ ctx }: { ctx: PageContext }) {
  const t = await getTranslations("webOverview");
  let rows: Awaited<ReturnType<typeof memberBreakdown>>;
  try {
    rows = await memberBreakdown(await getSupabase(), {
      from: ctx.range.start,
      to: ctx.range.end,
      memberIds: ctx.memberId ? [ctx.memberId] : undefined,
    });
  } catch {
    return <BlockError title={t("byMember")} />;
  }
  const spenders = rows
    .filter((r) => r.expenseMinor > 0n)
    .sort((a, b) =>
      a.expenseMinor === b.expenseMinor ? 0 : a.expenseMinor > b.expenseMinor ? -1 : 1,
    );
  return (
    <Block title={t("byMember")}>
      {spenders.length === 0 ? (
        <EmptyState message={t("noMembers")} />
      ) : (
        <Bars
          label={t("byMember")}
          rows={spenders.map((r) => ({
            key: r.memberId,
            weight: Number(r.expenseMinor),
            label: (
              <>
                <MemberAvatar name={r.displayName} size={24} />
                <span className="truncate">{r.displayName}</span>
              </>
            ),
            value: <AmountText minor={r.expenseMinor} kind="expense" size="md" />,
          }))}
        />
      )}
    </Block>
  );
}
