"use client";

import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";

import { existingKeysAction, importBatchAction } from "@/app/(app)/settings/data-actions";
import { Field, FormError, NativeSelect, SectionCard } from "@/components/settings/form-bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  buildRows,
  guessMapping,
  IMPORT_FIELDS,
  type ImportField,
  type ImportLookups,
  MAX_IMPORT_ROWS,
  type Mapping,
  PREVIEW_ROWS,
  parseCsv,
  splitDuplicates,
} from "@/lib/csv-import";

const BATCH = 100;
const NONE = "-1";

interface Summary {
  created: number;
  duplicates: number;
  invalid: number;
  failed: number;
}

/** Upload -> map columns -> preview 20 rows with problems -> import in batches. Nothing is sent until "Import". */
export function CsvImport({ lookups }: { lookups: ImportLookups }) {
  const t = useTranslations("webData.import");
  const tAll = useTranslations();
  const [rows, setRows] = useState<string[][] | null>(null);
  const [fileName, setFileName] = useState("");
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [walletId, setWalletId] = useState(lookups.defaultWalletId);
  const [error, setError] = useState<string | undefined>();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => {
    if (!rows || !mapping) return null;
    return buildRows(rows, mapping, { ...lookups, defaultWalletId: walletId });
  }, [rows, mapping, lookups, walletId]);

  const header = rows?.[0] ?? [];
  const valid = parsed?.filter((r) => r.record) ?? [];
  const invalid = (parsed?.length ?? 0) - valid.length;
  const busy = progress !== null;

  const msg = (key: string) => tAll(key as never);

  async function onFile(file: File | undefined) {
    setError(undefined);
    setSummary(null);
    setRows(null);
    setMapping(null);
    if (!file) return;
    setFileName(file.name);
    const parsedRows = parseCsv(await file.text());
    if (parsedRows.length < 2) return setError(t("empty"));
    if (parsedRows.length - 1 > MAX_IMPORT_ROWS) {
      return setError(t("tooMany", { max: MAX_IMPORT_ROWS }));
    }
    setRows(parsedRows);
    setMapping(guessMapping(parsedRows[0] as string[]));
  }

  function reset() {
    setRows(null);
    setMapping(null);
    setFileName("");
    setSummary(null);
    setError(undefined);
    if (input.current) input.current.value = "";
  }

  async function run() {
    setError(undefined);
    const records = valid.flatMap((r) => (r.record ? [r.record] : []));
    if (records.length === 0) return;
    setProgress({ done: 0, total: records.length });
    const dates = records.map((r) => r.occurredOn).sort();
    const existing = await existingKeysAction({
      from: dates[0] as string,
      to: dates[dates.length - 1] as string,
    });
    if (!existing.ok) {
      setProgress(null);
      return setError(existing.error ?? t("failed"));
    }
    const { fresh, duplicates } = splitDuplicates(records, existing.data?.keys ?? []);
    let created = 0;
    let failed = 0;
    for (let i = 0; i < fresh.length; i += BATCH) {
      const batch = fresh.slice(i, i + BATCH);
      const r = await importBatchAction(batch);
      if (!r.ok) {
        setProgress(null);
        setSummary({ created, duplicates, invalid, failed: failed + (fresh.length - i) });
        return setError(r.error ?? t("failed"));
      }
      created += r.data?.created ?? 0;
      failed += r.data?.failed.length ?? 0;
      setProgress({ done: Math.min(i + BATCH, fresh.length), total: fresh.length });
    }
    setProgress(null);
    setSummary({ created, duplicates, invalid, failed });
    setRows(null);
    setMapping(null);
    if (input.current) input.current.value = "";
  }

  const columnOptions = [
    { value: NONE, label: t("notInFile") },
    ...header.map((h, i) => ({ value: String(i), label: h || t("column", { n: i + 1 }) })),
  ];

  return (
    <SectionCard title={t("title")} description={t("description", { max: MAX_IMPORT_ROWS })}>
      <FormError message={error} />
      {summary ? (
        <div
          role="status"
          className="flex flex-col gap-1 rounded-md border border-border p-3 text-base"
        >
          <p className="font-semibold">{t("done", { count: summary.created })}</p>
          {summary.duplicates > 0 ? (
            <p>{t("skippedDuplicates", { count: summary.duplicates })}</p>
          ) : null}
          {summary.invalid > 0 ? <p>{t("skippedInvalid", { count: summary.invalid })}</p> : null}
          {summary.failed > 0 ? <p>{t("failedRows", { count: summary.failed })}</p> : null}
        </div>
      ) : null}
      <Field label={t("file")} hint={t("fileHint")}>
        {(a) => (
          <input
            id={a.id}
            ref={input}
            type="file"
            accept=".csv,text/csv"
            disabled={busy}
            aria-describedby={a.describedBy}
            onChange={(e) => void onFile(e.target.files?.[0])}
            className="block w-full text-base file:mr-3 file:h-10 file:rounded-md file:border file:border-border file:bg-card file:px-4 file:text-sm file:font-medium"
          />
        )}
      </Field>

      {rows && mapping && parsed ? (
        <>
          <div className="flex flex-col gap-3">
            <h3 className="text-base font-semibold">{t("mapTitle", { name: fileName })}</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {IMPORT_FIELDS.map((f: ImportField) => (
                <Field key={f} label={t(`fields.${f}`)}>
                  {(a) => (
                    <NativeSelect
                      id={a.id}
                      value={String(mapping[f] ?? NONE)}
                      disabled={busy}
                      onChange={(v) =>
                        setMapping({ ...mapping, [f]: v === NONE ? null : Number(v) })
                      }
                      options={columnOptions}
                    />
                  )}
                </Field>
              ))}
              <Field label={t("defaultWallet")} hint={t("defaultWalletHint")}>
                {(a) => (
                  <NativeSelect
                    id={a.id}
                    value={walletId}
                    disabled={busy}
                    onChange={setWalletId}
                    options={lookups.wallets.map((w) => ({ value: w.id, label: w.name }))}
                  />
                )}
              </Field>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <p role="status" className="text-base">
              {t("summary", { total: parsed.length, valid: valid.length, invalid })}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-small">
                <caption className="sr-only">
                  {t("previewCaption", { count: PREVIEW_ROWS })}
                </caption>
                <thead>
                  <tr className="border-b border-border text-left text-text-muted">
                    <th scope="col" className="py-2 pr-3 font-medium">
                      {t("line")}
                    </th>
                    {IMPORT_FIELDS.map((f) => (
                      <th key={f} scope="col" className="px-2 py-2 font-medium">
                        {t(`fields.${f}`)}
                      </th>
                    ))}
                    <th scope="col" className="py-2 pl-3 font-medium">
                      {t("status")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {parsed.slice(0, PREVIEW_ROWS).map((r) => (
                    <tr key={r.line} className="align-top">
                      <th scope="row" className="py-2 pr-3 text-left font-normal">
                        {r.line}
                      </th>
                      {IMPORT_FIELDS.map((f) => {
                        const idx = mapping[f];
                        const bad = r.issues.some((i) => i.field === f);
                        return (
                          <td key={f} className={`px-2 py-2 ${bad ? "text-danger" : ""}`}>
                            {idx === null ? "" : (r.cells[idx] ?? "")}
                          </td>
                        );
                      })}
                      <td className="py-2 pl-3">
                        {r.record ? (
                          <Badge variant="income">{t("ok")}</Badge>
                        ) : (
                          <ul className="flex flex-col gap-0.5 text-danger">
                            {r.issues.map((i) => (
                              <li key={`${i.field}-${i.key}`}>{msg(i.key)}</li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {parsed.length > PREVIEW_ROWS ? (
              <p className="text-small text-text-muted">
                {t("previewMore", { count: parsed.length - PREVIEW_ROWS })}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" disabled={busy || valid.length === 0} onClick={() => void run()}>
              {busy ? t("importing", progress) : t("import", { count: valid.length })}
            </Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={reset}>
              {t("cancel")}
            </Button>
          </div>
          <p className="text-small text-text-muted">{t("importNote")}</p>
        </>
      ) : null}
    </SectionCard>
  );
}
