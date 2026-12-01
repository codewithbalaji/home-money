"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

export interface MemberOption {
  id: string;
  name: string;
}

// Radix select + popper load after first paint to protect the first-load JS budget.
const Impl = dynamic(() => import("./member-filter-impl"), {
  ssr: false,
  loading: () => <Skeleton className="h-10 w-44" />,
});

/** Member filter in `?member=<id>`; absent = everyone. Options come from the page (server-fetched). */
export function MemberFilter({ members }: { members: MemberOption[] }) {
  return <Impl members={members} />;
}
