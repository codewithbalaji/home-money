"use client";

import { Download } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";
import { exportHref } from "@/lib/txn-filters";

/** Plain link to the streaming CSV route with the current filters. */
export function ExportButton() {
  const t = useTranslations("webTransactions");
  const params = useSearchParams();
  return (
    <a href={exportHref(params)} download className={buttonVariants({ variant: "outline" })}>
      <Download aria-hidden="true" strokeWidth={1.75} />
      {t("exportCsv")}
    </a>
  );
}
