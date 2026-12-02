import "server-only";

import { debtProgress } from "@home-money/backend/api";
import { cache } from "react";

import { getSupabase } from "@/lib/session";

/** One debt_progress RPC per request, shared by the goals and calculators blocks. */
export const getDebts = cache(async () => debtProgress(await getSupabase()));
