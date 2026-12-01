"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

export const NetWorthChartLazy = dynamic(() => import("./chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-60 w-full" />,
});
