"use client";

import { Menu } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { Button } from "@/components/ui/button";

const MobileDrawer = dynamic(() => import("./mobile-drawer"), { ssr: false });

/** Top bar + drawer below 1024px. `children` is the server-rendered sidebar content. */
export function MobileNav({ title, children }: { title: string; children: ReactNode }) {
  const t = useTranslations("webNav");
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border bg-surface px-3 lg:hidden">
      <Button variant="ghost" size="icon" aria-label={t("openMenu")} onClick={() => setOpen(true)}>
        <Menu className="size-5" strokeWidth={1.75} aria-hidden="true" />
      </Button>
      <span className="text-section font-semibold text-primary">{title}</span>
      {open ? <MobileDrawer onClose={() => setOpen(false)}>{children}</MobileDrawer> : null}
    </header>
  );
}
