"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { openQuickAdd } from "@/lib/quick-add-events";

/** Primary "+ Add" button: opens the Quick Add dialog (also bound to the `n` key). */
export function AddButton({ onClick }: { onClick?: () => void }) {
  const t = useTranslations("webShell");
  return (
    <Button type="button" onClick={onClick ?? openQuickAdd} aria-keyshortcuts="n">
      <Plus aria-hidden="true" strokeWidth={1.75} />
      {t("add")}
    </Button>
  );
}
