"use client";

import { ChevronsUpDown, LogOut } from "lucide-react";
import { useTranslations } from "next-intl";

import { signOut } from "@/app/(auth)/actions";
import { MemberAvatar } from "@/components/member-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function UserMenu({ label }: { label: string }) {
  const t = useTranslations("webShell");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-11 w-full items-center gap-2 rounded-md px-2 text-left text-small outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
        <MemberAvatar name={label} />
        <span className="sr-only">{t("accountMenu")}</span>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <ChevronsUpDown
          className="size-4 shrink-0 text-text-muted"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-56">
        <DropdownMenuLabel className="truncate">{label}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <form action={signOut}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full">
              <LogOut aria-hidden="true" strokeWidth={1.75} />
              {t("signOut")}
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
