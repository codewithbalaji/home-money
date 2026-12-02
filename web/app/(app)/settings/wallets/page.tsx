import { balanceCheckGaps, walletBalances } from "@home-money/backend/api";
import { addDays, todayIn } from "@home-money/backend/dates";
import { fromMinor } from "@home-money/backend/money";
import { getTranslations } from "next-intl/server";

import { apiClient, requireContext } from "@/components/settings/server";
import { WalletsPanel } from "@/components/settings/wallets-panel";
import { PageHeader } from "@/components/shell/page-header";

export default async function WalletsPage() {
  const [ctx, t] = await Promise.all([requireContext(), getTranslations("webSettings")]);
  const client = await apiClient();
  const isAdmin = ctx.member.role === "admin";
  const today = todayIn(ctx.household.timezone);
  const [balances, checks] = await Promise.all([
    walletBalances(client),
    balanceCheckGaps(client, { from: addDays(today, -90), to: today }),
  ]);
  return (
    <>
      <PageHeader title={t("nav.wallets")} />
      <WalletsPanel
        isAdmin={isAdmin}
        checks={checks.slice(0, 8)}
        wallets={balances.map((w) => ({
          id: w.walletId,
          name: w.name,
          kind: w.kind,
          shared: w.memberId === null,
          isArchived: w.isArchived,
          opening: fromMinor(w.openingBalanceMinor, ctx.household.currency_code),
          balanceMinor: w.balanceMinor,
          canEdit: isAdmin || w.memberId === ctx.member.id,
        }))}
      />
    </>
  );
}
