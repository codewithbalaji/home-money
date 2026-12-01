"use client";

import type { CategoryColorToken } from "@home-money/backend/design";
import { Pencil, Plus } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { AmountText } from "@/components/amount-text";
import { CategoryIcon } from "@/components/category-icon";
import { DueBadge } from "@/components/due-badge";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useSettings } from "@/lib/settings";
import type { BillGroups, BillView } from "./grouping";
import type { MarkPaidDebt } from "./mark-paid-dialog";

// Dialogs (forms, split maths, Server Action stubs) load on first open, not with the page.
const MarkPaidDialog = dynamic(() => import("./mark-paid-dialog"), { ssr: false });
const BillFormDialog = dynamic(() => import("./bill-form-dialog"), { ssr: false });

export interface BillsBoardProps {
  groups: BillGroups;
  categories: { id: string; name: string; icon: string; color: CategoryColorToken }[];
  wallets: { id: string; name: string }[];
  debts: { id: string; name: string; outstandingMinor: bigint; rateBps: number | null }[];
  today: string;
  defaultWalletId: string;
}

type Dialog = { type: "paid"; bill: BillView } | { type: "form"; bill: BillView | null } | null;

/** The grouped bills list with Mark paid and add/edit dialogs. Rendered on the server, hydrated here. */
export function BillsBoard({
  groups,
  categories,
  wallets,
  debts,
  today,
  defaultWalletId,
}: BillsBoardProps) {
  const t = useTranslations("webBills");
  const tf = useTranslations("webBills.frequency");
  const { date } = useSettings();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);
  const cat = new Map(categories.map((c) => [c.id, c]));
  const debt = new Map(debts.map((d) => [d.id, d]));
  const total =
    groups.overdue.length + groups.week.length + groups.later.length + groups.inactive.length;

  const sections: { key: keyof BillGroups; title: string }[] = [
    { key: "overdue", title: t("groups.overdue") },
    { key: "week", title: t("groups.week") },
    { key: "later", title: t("groups.later") },
    { key: "inactive", title: t("groups.inactive") },
  ];

  const paidDebt = (b: BillView): MarkPaidDebt | null => {
    const d = b.debtId ? debt.get(b.debtId) : undefined;
    return d ? { outstandingMinor: d.outstandingMinor, rateBps: d.rateBps } : null;
  };

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setDialog({ type: "form", bill: null })}>
          <Plus aria-hidden="true" strokeWidth={1.75} />
          {t("add")}
        </Button>
      </div>
      {total === 0 ? (
        <Card>
          <EmptyState
            message={t("empty")}
            action={
              <Button variant="outline" onClick={() => setDialog({ type: "form", bill: null })}>
                {t("add")}
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {sections.map(({ key, title }) =>
            groups[key].length === 0 ? null : (
              <section key={key} aria-labelledby={`bills-${key}`} className="flex flex-col gap-2">
                <h2 id={`bills-${key}`} className="text-section font-semibold">
                  {title}
                  <span className="ml-2 text-small font-normal text-text-muted">
                    {groups[key].length}
                  </span>
                </h2>
                <Card className="gap-0 p-0">
                  <ul className="divide-y divide-border">
                    {groups[key].map((b) => {
                      const c = cat.get(b.categoryId);
                      const linked = b.debtId ? debt.get(b.debtId) : undefined;
                      return (
                        <li
                          key={b.id}
                          data-testid="bill-row"
                          className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3"
                        >
                          <CategoryIcon name={c?.icon} color={c?.color} />
                          <div className="min-w-0 flex-1 basis-40">
                            <p className="truncate font-medium">{b.name}</p>
                            <p className="text-small text-text-muted">
                              {tf(b.frequency)}
                              {" · "}
                              {t("dueOn", { date: date(b.nextDueOn) })}
                              {linked ? ` · ${t("linked", { name: linked.name })}` : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1">
                              {b.isAmountVariable ? (
                                <span className="text-text-muted">
                                  <span aria-hidden="true">≈</span>
                                  <span className="sr-only">{t("approx")}</span>
                                </span>
                              ) : null}
                              <AmountText minor={b.amountMinor} />
                            </span>
                            {b.isActive ? <DueBadge days={b.days} /> : null}
                          </div>
                          <div className="ml-auto flex items-center gap-1">
                            {b.isActive ? (
                              <Button
                                size="sm"
                                onClick={() => setDialog({ type: "paid", bill: b })}
                              >
                                {t("markPaid.action")}
                              </Button>
                            ) : null}
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={t("editAria", { name: b.name })}
                              onClick={() => setDialog({ type: "form", bill: b })}
                            >
                              <Pencil aria-hidden="true" strokeWidth={1.75} />
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              </section>
            ),
          )}
        </div>
      )}
      {dialog?.type === "paid" ? (
        <MarkPaidDialog
          key={dialog.bill.id}
          bill={dialog.bill}
          wallets={wallets}
          debt={paidDebt(dialog.bill)}
          today={today}
          defaultWalletId={defaultWalletId}
          onClose={close}
        />
      ) : null}
      {dialog?.type === "form" ? (
        <BillFormDialog
          key={dialog.bill?.id ?? "new"}
          bill={dialog.bill}
          categories={categories}
          wallets={wallets}
          debts={debts}
          today={today}
          onClose={close}
        />
      ) : null}
    </>
  );
}
