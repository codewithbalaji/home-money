"use client";

import { useMutation } from "@tanstack/react-query";
import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import {
  deleteTransactionAction,
  loadMoreTransactionsAction,
  restoreTransactionAction,
  type TxnInputData,
  updateTransactionAction,
} from "@/app/(app)/actions";
import { AmountText } from "@/components/amount-text";
import { CategoryIcon } from "@/components/category-icon";
import { EmptyState } from "@/components/empty-state";
import { MemberAvatar } from "@/components/member-avatar";
import { QueryProvider } from "@/components/query-provider";
import { TransactionRow } from "@/components/transaction-row";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { categoryColor } from "@/lib/category-color";
import { useSettings } from "@/lib/settings";
import type { TxnCursor, TxnFilter, TxnPage, TxnRow } from "@/lib/transactions";

const EditDialog = dynamic(() => import("./edit-dialog"), { ssr: false });

function DateCell({ iso }: { iso: string }) {
  const { date } = useSettings();
  return <span className="whitespace-nowrap">{date(iso)}</span>;
}

function useCategoryLabel() {
  const t = useTranslations("webTransactions");
  return (r: TxnRow) =>
    r.kind === "transfer"
      ? t("transferTo", { from: r.walletName ?? "", to: r.toWalletName ?? "" })
      : (r.categoryName ?? t("uncategorised"));
}

function CategoryCell({ row, onOpen }: { row: TxnRow; onOpen: (r: TxnRow) => void }) {
  const label = useCategoryLabel();
  return (
    <button
      type="button"
      onClick={() => onOpen(row)}
      className="flex items-center gap-2 rounded-sm text-left font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      <CategoryIcon
        name={row.kind === "transfer" ? "wallet" : row.categoryIcon}
        color={categoryColor(row.categoryGroup)}
      />
      {label(row)}
    </button>
  );
}

function Head({ k }: { k: "date" | "category" | "note" | "member" | "wallet" | "amount" }) {
  const t = useTranslations("webTransactions");
  return <>{t(k)}</>;
}

const features = tableFeatures({});
const helper = createColumnHelper<typeof features, TxnRow>();

// Columns that need the row-open callback get it through table meta-free closure in the component.
function makeColumns(onOpen: (r: TxnRow) => void) {
  return helper.columns([
    helper.accessor("occurredOn", {
      id: "date",
      header: () => <Head k="date" />,
      cell: (c) => <DateCell iso={c.getValue()} />,
    }),
    helper.display({
      id: "category",
      header: () => <Head k="category" />,
      cell: (c) => <CategoryCell row={c.row.original} onOpen={onOpen} />,
    }),
    helper.accessor("note", {
      header: () => <Head k="note" />,
      cell: (c) => <span className="block max-w-64 truncate text-text-muted">{c.getValue()}</span>,
    }),
    helper.display({
      id: "member",
      header: () => <Head k="member" />,
      cell: (c) => (
        <span className="flex items-center gap-2">
          <MemberAvatar
            name={c.row.original.memberName}
            emoji={c.row.original.memberEmoji}
            size={24}
          />
          {c.row.original.memberName}
        </span>
      ),
    }),
    helper.accessor("walletName", { id: "wallet", header: () => <Head k="wallet" /> }),
    helper.display({
      id: "amount",
      header: () => <Head k="amount" />,
      cell: (c) => (
        <AmountText
          minor={c.row.original.amountMinor}
          kind={c.row.original.kind}
          className="justify-end"
        />
      ),
    }),
  ]);
}

function TransactionsTableInner({
  initial,
  filter,
}: {
  initial: TxnPage;
  /** Same filter the server used for `initial` (needed to load more pages). */
  filter: TxnFilter;
}) {
  const t = useTranslations("webTransactions");
  const router = useRouter();
  const [items, setItems] = useState(initial.items);
  const [cursor, setCursor] = useState<TxnCursor | null>(initial.nextCursor);
  const [seen, setSeen] = useState(initial);
  const [editing, setEditing] = useState<TxnRow | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);

  // New server data (filter change, router.refresh after a mutation) replaces what we show.
  if (seen !== initial) {
    setSeen(initial);
    setItems(initial.items);
    setCursor(initial.nextCursor);
  }

  const [columns] = useState(() => makeColumns((r) => setEditing(r)));
  const table = useTable({ features, columns, data: items });

  const loadMore = async () => {
    if (!cursor) return;
    setLoadingMore(true);
    setLoadError(false);
    try {
      const page = await loadMoreTransactionsAction(filter, cursor);
      setItems((cur) => {
        const ids = new Set(cur.map((r) => r.id));
        return [...cur, ...page.items.filter((r) => !ids.has(r.id))];
      });
      setCursor(page.nextCursor);
    } catch {
      setLoadError(true);
    } finally {
      setLoadingMore(false);
    }
  };

  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<TxnInputData> }) =>
      updateTransactionAction(id, patch),
    // Optimistic: show the edit at once; roll back on failure.
    onMutate: ({ id, patch }) => {
      const before = items;
      setItems((cur) =>
        cur.map((r) =>
          r.id === id
            ? {
                ...r,
                kind: patch.kind ?? r.kind,
                amountMinor:
                  patch.amountMinor !== undefined ? Number(patch.amountMinor) : r.amountMinor,
                occurredOn: patch.occurredOn ?? r.occurredOn,
                note: patch.note === undefined ? r.note : patch.note,
              }
            : r,
        ),
      );
      return { before };
    },
    onSuccess: (row) => {
      setItems((cur) => cur.map((r) => (r.id === row.id ? row : r)));
      toast(t("saved"));
      router.refresh();
    },
    onError: (_e, _v, ctx) => {
      if (ctx) setItems(ctx.before);
      toast.error(t("saveFailed"));
    },
  });

  const remove = useMutation({
    mutationFn: (row: TxnRow) => deleteTransactionAction(row.id),
    onMutate: (row) => {
      const before = items;
      setItems((cur) => cur.filter((r) => r.id !== row.id));
      return { before };
    },
    onSuccess: (_d, row) => {
      toast(t("deleted"), {
        duration: 5000,
        action: {
          label: t("undo"),
          onClick: () => {
            restoreTransactionAction(row.id)
              .then(() => {
                toast(t("restored"));
                router.refresh();
              })
              .catch(() => toast.error(t("restoreFailed")));
          },
        },
      });
      router.refresh();
    },
    onError: (_e, _v, ctx) => {
      if (ctx) setItems(ctx.before);
      toast.error(t("deleteFailed"));
    },
  });

  if (items.length === 0) {
    return <EmptyState message={t("emptyFiltered")} />;
  }

  return (
    <>
      <div className="hidden md:block">
        <Table aria-label={t("tableLabel")}>
          <TableHeader>
            {table.getHeaderGroups().map((g) => (
              <TableRow key={g.id}>
                {g.headers.map((h) => (
                  <TableHead
                    key={h.id}
                    scope="col"
                    className={h.column.id === "amount" ? "text-right" : undefined}
                  >
                    {h.isPlaceholder ? null : <table.FlexRender header={h} />}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id} className="h-11">
                {row.getAllCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className={cell.column.id === "amount" ? "text-right" : undefined}
                  >
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul aria-label={t("listLabel")} className="divide-y divide-border md:hidden">
        {items.map((r) => (
          <MobileRow key={r.id} row={r} onOpen={setEditing} />
        ))}
      </ul>

      <div className="mt-4 flex flex-col items-center gap-2">
        <p className="text-small text-text-muted" aria-live="polite">
          {t("count", { count: items.length })}
        </p>
        {loadError ? (
          <p role="alert" className="text-small text-danger">
            {t("loadFailed")}
          </p>
        ) : null}
        {cursor ? (
          <Button variant="outline" onClick={() => void loadMore()} disabled={loadingMore}>
            {loadingMore ? t("loading") : t("loadMore")}
          </Button>
        ) : null}
      </div>

      {editing ? (
        <EditDialog
          row={editing}
          onClose={() => setEditing(null)}
          onSave={(id, patch) => update.mutate({ id, patch })}
          onDelete={(row) => remove.mutate(row)}
        />
      ) : null}
    </>
  );
}

function MobileRow({ row, onOpen }: { row: TxnRow; onOpen: (r: TxnRow) => void }) {
  const label = useCategoryLabel();
  return (
    <li>
      <button type="button" className="w-full text-left" onClick={() => onOpen(row)}>
        <TransactionRow
          categoryName={label(row)}
          categoryIcon={row.kind === "transfer" ? "wallet" : row.categoryIcon}
          categoryColor={categoryColor(row.categoryGroup)}
          note={row.note}
          memberName={row.memberName}
          memberEmoji={row.memberEmoji}
          walletName={row.walletName}
          amountMinor={row.amountMinor}
          kind={row.kind}
        />
      </button>
    </li>
  );
}

export function TransactionsTable(props: Parameters<typeof TransactionsTableInner>[0]) {
  return (
    <QueryProvider>
      <TransactionsTableInner {...props} />
    </QueryProvider>
  );
}
