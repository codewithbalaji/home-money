"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

// Table + TanStack Query + toasts are split out of the route's first-load JS. The server still
// renders the rows (ssr), so the list is visible immediately and becomes interactive once loaded.
export const TransactionsTableLazy = dynamic(
  () => import("./table").then((m) => m.TransactionsTable),
  { loading: () => <Skeleton className="h-64 w-full" /> },
);
