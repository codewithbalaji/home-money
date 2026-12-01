"use client";

import dynamic from "next/dynamic";

import { MemberAvatar } from "@/components/member-avatar";

// Dropdown (radix + popper) is loaded after first paint; the fallback looks identical.
const UserMenu = dynamic(() => import("./user-menu").then((m) => m.UserMenu), {
  ssr: false,
  loading: () => null,
});

export function UserMenuLazy({ label }: { label: string }) {
  return (
    <div className="relative">
      <div className="flex h-11 items-center gap-2 px-2 text-small" aria-hidden="true">
        <MemberAvatar name={label} />
        <span className="min-w-0 flex-1 truncate">{label}</span>
      </div>
      <div className="absolute inset-0 bg-surface [&:empty]:hidden">
        <UserMenu label={label} />
      </div>
    </div>
  );
}
