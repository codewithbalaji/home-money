"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { txnParsers } from "@/lib/search-params";
import { ALL, hasListFilters, toUrlFilters } from "@/lib/txn-filters";

export interface FilterOptions {
  categories: { id: string; name: string }[];
  wallets: { id: string; name: string }[];
}

/** Search, category, wallet and kind filters. State lives in the URL (nuqs); server re-renders on change. */
export function TransactionFilters({ options }: { options: FilterOptions }) {
  const t = useTranslations("webTransactions");
  const [filters, setFilters] = useQueryStates(txnParsers, {
    shallow: false,
    clearOnDefault: true,
  });
  const [text, setText] = useState(filters.q ?? "");

  // Debounce typing into the URL.
  useEffect(() => {
    const next = toUrlFilters({ q: text }).q;
    if (next === (filters.q ?? null)) return;
    const id = setTimeout(() => void setFilters({ q: next }), 300);
    return () => clearTimeout(id);
  }, [text, filters.q, setFilters]);

  // Keep the box in sync with back/forward navigation.
  useEffect(() => setText(filters.q ?? ""), [filters.q]);

  const set = (patch: Parameters<typeof toUrlFilters>[0]) =>
    void setFilters(toUrlFilters({ ...filters, ...patch }));

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <div className="relative min-w-48 flex-1">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted"
          strokeWidth={1.75}
        />
        <Input
          type="search"
          aria-label={t("searchLabel")}
          placeholder={t("searchPlaceholder")}
          className="pl-9"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <NativeSelect
        aria-label={t("category")}
        className="w-44"
        value={filters.category ?? ALL}
        onChange={(e) => set({ category: e.target.value })}
      >
        <option value={ALL}>{t("allCategories")}</option>
        {options.categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        aria-label={t("wallet")}
        className="w-40"
        value={filters.wallet ?? ALL}
        onChange={(e) => set({ wallet: e.target.value })}
      >
        <option value={ALL}>{t("allWallets")}</option>
        {options.wallets.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect
        aria-label={t("kind")}
        className="w-36"
        value={filters.kind ?? ALL}
        onChange={(e) => set({ kind: e.target.value })}
      >
        <option value={ALL}>{t("allKinds")}</option>
        <option value="expense">{t("kindExpense")}</option>
        <option value="income">{t("kindIncome")}</option>
        <option value="transfer">{t("transfer")}</option>
      </NativeSelect>
      {hasListFilters(toUrlFilters(filters)) ? (
        <Button
          variant="ghost"
          onClick={() => void setFilters({ q: null, category: null, wallet: null, kind: null })}
        >
          {t("clearFilters")}
        </Button>
      ) : null}
    </div>
  );
}
