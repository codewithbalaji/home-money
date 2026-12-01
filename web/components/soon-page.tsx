import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/shell/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/** Placeholder for pages that ship in a later phase, so navigation works. */
export async function SoonPage({ navKey }: { navKey: "bills" | "loans" | "plan" | "netWorth" }) {
  const [nav, t] = await Promise.all([getTranslations("webNav"), getTranslations("webSoon")]);
  return (
    <>
      <PageHeader title={nav(navKey)} />
      <Card>
        <EmptyState
          message={t("message")}
          action={
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              {t("action")}
            </Link>
          }
        />
      </Card>
    </>
  );
}
