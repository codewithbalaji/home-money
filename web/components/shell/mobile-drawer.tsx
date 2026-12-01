"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/** Loaded lazily on first open so radix dialog stays out of first-load JS. */
export default function MobileDrawer({
  onClose,
  children,
}: {
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("webNav");
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="left"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) onClose();
        }}
      >
        <SheetTitle className="sr-only">{t("menuTitle")}</SheetTitle>
        <SheetDescription className="sr-only">{t("main")}</SheetDescription>
        {children}
      </SheetContent>
    </Sheet>
  );
}
