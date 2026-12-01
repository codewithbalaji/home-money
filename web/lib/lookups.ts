"use client";

import type { CategoryRecord, MemberRecord, WalletRecord } from "@home-money/backend/api";
import { useQuery } from "@tanstack/react-query";
import { getLookupsAction } from "@/app/(app)/actions";

export interface Lookups {
  wallets: WalletRecord[];
  categories: CategoryRecord[];
  usage: Map<string, number>;
  members: MemberRecord[];
}

/** Wallets, categories (+ usage counts) and members: one server round trip, cached for 5 minutes. */
export function useLookups(enabled = true) {
  return useQuery<Lookups>({
    queryKey: ["lookups"],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const d = await getLookupsAction();
      return { ...d, usage: new Map(d.usage) };
    },
  });
}
