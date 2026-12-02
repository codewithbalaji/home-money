"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

// Recharts is heavy: load it on the client after first paint, never in first-load JS.
export const InOutChartLazy = dynamic(() => import("./charts"), {
  ssr: false,
  loading: () => <Skeleton className="h-60 w-full" />,
});

export const CategoryBarChartLazy = dynamic(
  () => import("./charts").then((m) => m.CategoryBarChart),
  { ssr: false, loading: () => <Skeleton className="h-60 w-full" /> },
);
