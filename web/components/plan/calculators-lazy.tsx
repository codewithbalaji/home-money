"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

// Calculators only matter once someone scrolls to them: keep them out of first-load JS.
export const CalculatorsLazy = dynamic(() => import("./calculators"), {
  ssr: false,
  loading: () => <Skeleton className="h-96 w-full" />,
});
