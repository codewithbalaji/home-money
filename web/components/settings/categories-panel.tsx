"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  moveCategoryAction,
  saveCategoryAction,
  setCategoryArchivedAction,
} from "@/app/(app)/settings/actions";
import { CategoryIcon } from "@/components/category-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Field, FormError, NativeSelect, SectionCard } from "./form-bits";
import { CATEGORY_ICON_NAMES, groupColor } from "./mappers";
import { useAction } from "./use-action";

type Kind = "expense" | "income";
const GROUPS = [
  "home",
  "food",
  "transport",
  "loans",
  "education",
  "personal",
  "health",
  "functions",
  "gold",
  "savings",
  "other",
] as const;

export interface CategoryView {
  id: string;
  kind: Kind;
  name: string;
  groupKey: string;
  icon: string;
  isArchived: boolean;
}

function IconPicker({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-small font-medium">{label}</legend>
      <div className="flex flex-wrap gap-1">
        {CATEGORY_ICON_NAMES.map((n) => (
          <label key={n} className="cursor-pointer">
            <input
              type="radio"
              name={`icon-${label}`}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              aria-label={n.replace(/-/g, " ")}
              className="peer sr-only"
            />
            <span
              className={cn(
                "flex rounded-md border-2 border-transparent p-0.5 peer-checked:border-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
              )}
            >
              <CategoryIcon name={n} size={32} />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function CategoryForm({
  kind,
  initial,
  submitLabel,
  onDone,
}: {
  kind: Kind;
  initial: { id?: string; name: string; groupKey: string; icon: string };
  submitLabel: string;
  onDone: () => void;
}) {
  const t = useTranslations("webSettings");
  const [name, setName] = useState(initial.name);
  const [group, setGroup] = useState(initial.groupKey);
  const [icon, setIcon] = useState(initial.icon);
  const { run, pending, fieldErrors, error } = useAction();
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveCategoryAction({ id: initial.id, kind, name, groupKey: group, icon }), {
          success: initial.id ? t("categories.updated") : t("categories.added"),
          onOk: () => {
            if (!initial.id) setName("");
            onDone();
          },
        });
      }}
    >
      <FormError message={error} />
      <Field label={t("categories.name")} error={fieldErrors.name}>
        {(a) => (
          <Input
            id={a.id}
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={a.invalid || undefined}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>
      <Field label={t("categories.group")}>
        {(a) => (
          <NativeSelect
            id={a.id}
            value={group}
            onChange={setGroup}
            options={GROUPS.map((g) => ({ value: g, label: t(`categories.groups.${g}`) }))}
          />
        )}
      </Field>
      <IconPicker
        value={icon}
        onChange={setIcon}
        label={`${t("categories.icon")} ${initial.id ?? "new"}`}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {submitLabel}
        </Button>
        {initial.id ? (
          <Button type="button" variant="ghost" onClick={onDone}>
            {t("cancel")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function KindList({ kind, items }: { kind: Kind; items: CategoryView[] }) {
  const t = useTranslations("webSettings");
  const [editing, setEditing] = useState<string | null>(null);
  const act = useAction();
  const kindLabel = t(`categories.${kind}`);
  return (
    <div className="flex flex-col gap-6">
      <FormError message={act.error} />
      {items.length === 0 ? (
        <p className="text-base text-text-muted">{t("categories.empty")}</p>
      ) : (
        <ul
          aria-label={t("categories.listLabel", { kind: kindLabel })}
          className="flex flex-col divide-y divide-border"
        >
          {items.map((c, i) => (
            <li key={c.id} className="flex flex-col gap-3 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <CategoryIcon name={c.icon} color={groupColor(c.groupKey)} />
                <span
                  className={cn("min-w-0 flex-1 truncate", c.isArchived && "text-muted-foreground")}
                >
                  {c.name}
                </span>
                {c.isArchived ? <Badge>{t("categories.hidden")}</Badge> : null}
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={i === 0 || act.pending}
                    aria-label={t("categories.moveUp", { name: c.name })}
                    onClick={() =>
                      act.run(() => moveCategoryAction(kind, c.id, "up"), { toastError: true })
                    }
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={i === items.length - 1 || act.pending}
                    aria-label={t("categories.moveDown", { name: c.name })}
                    onClick={() =>
                      act.run(() => moveCategoryAction(kind, c.id, "down"), { toastError: true })
                    }
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-expanded={editing === c.id}
                    onClick={() => setEditing(editing === c.id ? null : c.id)}
                  >
                    {t("edit")}
                    <span className="sr-only"> {c.name}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      act.run(() => setCategoryArchivedAction(c.id, !c.isArchived), {
                        success: c.isArchived
                          ? t("categories.shownDone")
                          : t("categories.hiddenDone"),
                        toastError: true,
                      })
                    }
                  >
                    {c.isArchived ? t("categories.unhide") : t("categories.hide")}
                    <span className="sr-only"> {c.name}</span>
                  </Button>
                </div>
              </div>
              {editing === c.id ? (
                <CategoryForm
                  kind={kind}
                  initial={{ id: c.id, name: c.name, groupKey: c.groupKey, icon: c.icon }}
                  submitLabel={t("save")}
                  onDone={() => setEditing(null)}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <section className="flex flex-col gap-3 border-t border-border pt-4">
        <h3 className="text-small font-semibold">{t("categories.addTitle")}</h3>
        <CategoryForm
          key={items.length}
          kind={kind}
          initial={{ name: "", groupKey: "other", icon: "tag" }}
          submitLabel={t("categories.add")}
          onDone={() => {}}
        />
      </section>
    </div>
  );
}

export function CategoriesPanel({ categories }: { categories: CategoryView[] }) {
  const t = useTranslations("webSettings");
  const [kind, setKind] = useState<Kind>("expense");
  return (
    <SectionCard title={t("categories.title")}>
      {/* Light segmented control instead of Radix Tabs: keeps ~11 KB out of this route. */}
      <fieldset
        aria-label={t("categories.title")}
        className="inline-flex gap-1 self-start rounded-md bg-muted p-1"
      >
        <legend className="sr-only">{t("categories.title")}</legend>
        {(["expense", "income"] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={cn(
              "h-8 rounded-md px-3 text-small font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
              kind === k
                ? "bg-card text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t(`categories.${k}`)}
          </button>
        ))}
      </fieldset>
      <KindList key={kind} kind={kind} items={categories.filter((c) => c.kind === kind)} />
    </SectionCard>
  );
}
