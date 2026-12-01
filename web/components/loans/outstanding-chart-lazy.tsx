"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

// Recharts loads after first paint, never in the route's first-load JS.
export const OutstandingChartLazy = dynamic(() => import("./outstanding-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-60 w-full" />,
});
