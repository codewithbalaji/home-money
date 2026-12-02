import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useSettings } from "../settings";
import { getSupabase } from "../supabase";
import { createApiQuickAddSource } from "./api-source";
import type { QuickAddSource } from "./types";

/** The real data source (mock-source.ts is for tests only). */
export const QUICK_ADD_IS_MOCK = false;

/** Backend-backed source bound to my member id, default wallet and payment method. */
export function useQuickAddSource(): QuickAddSource {
  const { me } = useSettings();
  const { t } = useTranslation();
  const shared = t("mobileForm.shared");
  return useMemo(() => createApiQuickAddSource(getSupabase(), me, shared), [me, shared]);
}
