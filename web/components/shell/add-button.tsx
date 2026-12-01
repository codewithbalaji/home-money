"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

/** Primary "+ Add" button. Quick Add dialog is wired by the page via `onClick` (or wrap with DialogTrigger asChild). */
export function AddButton({ onClick }: { onClick?: () => void }) {
  const t = useTranslations("webShell");
  return (
    <Button type="button" onClick={onClick}>
      <Plus aria-hidden="true" strokeWidth={1.75} />
      {t("add")}
    </Button>
  );
}
