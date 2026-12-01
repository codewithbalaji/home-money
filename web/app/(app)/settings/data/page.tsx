import { listCategories, listMembers, listWallets } from "@home-money/backend/api";
import { Download } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SectionCard } from "@/components/settings/form-bits";
import {
  CsvImportLazy as CsvImport,
  DangerZoneLazy as DangerZone,
} from "@/components/settings/lazy";
import { apiClient, requireContext } from "@/components/settings/server";
import { PageHeader } from "@/components/shell/page-header";
import { buttonVariants } from "@/components/ui/button";
import { purgeDateLabel } from "@/lib/deletion";
import { prefsFromContext } from "@/lib/prefs";

export default async function DataPage() {
  const [t, td, ctx] = await Promise.all([
    getTranslations("webSettings"),
    getTranslations("webData"),
    requireContext(),
  ]);
  const client = await apiClient();
  const [wallets, categories, members] = await Promise.all([
    listWallets(client),
    listCategories(client),
    listMembers(client),
  ]);
  const active = wallets.filter((w) => !w.isArchived);
  const mine = active.find((w) => w.memberId === ctx.member.id) ?? active[0];
  return (
    <>
      <PageHeader title={t("nav.data")} />
      <div className="flex flex-col gap-6">
        <SectionCard title={td("export.title")} description={td("export.description")}>
          <div className="flex flex-wrap gap-2">
            <a
              href="/settings/data/transactions"
              download
              className={buttonVariants({ variant: "outline" })}
            >
              <Download aria-hidden="true" strokeWidth={1.75} />
              {td("export.csv")}
            </a>
            <a
              href="/settings/data/backup"
              download
              className={buttonVariants({ variant: "outline" })}
            >
              <Download aria-hidden="true" strokeWidth={1.75} />
              {td("export.json")}
            </a>
          </div>
          <p className="text-small text-muted-foreground">{td("export.note")}</p>
        </SectionCard>
        {mine ? (
          <CsvImport
            lookups={{
              currency: ctx.household.currency_code,
              wallets: active.map((w) => ({ id: w.id, name: w.name })),
              categories: categories
                .filter((c) => !c.isArchived)
                .map((c) => ({ id: c.id, name: c.name, kind: c.kind })),
              members: members.map((m) => ({ id: m.id, name: m.displayName })),
              defaultWalletId: mine.id,
              defaultMemberId: ctx.member.id,
            }}
          />
        ) : null}
        <DangerZone
          isAdmin={ctx.member.role === "admin"}
          householdName={ctx.household.name}
          pendingDate={
            ctx.deletionRequestedAt
              ? purgeDateLabel(ctx.deletionRequestedAt, prefsFromContext(ctx))
              : null
          }
        />
      </div>
    </>
  );
}
