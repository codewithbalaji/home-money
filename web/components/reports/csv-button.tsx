"use client";

import { Download } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { toCsv } from "@/lib/csv";

/** Client-side CSV download of the exact table on screen (values arrive pre-formatted, plain numbers). */
export function CsvButton({
  filename,
  header,
  rows,
  textCols,
}: {
  filename: string;
  header: string[];
  rows: string[][];
  textCols?: number[];
}) {
  const t = useTranslations("webReports");
  const onClick = () => {
    const blob = new Blob([`﻿${toCsv(header, rows, textCols)}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <Button type="button" variant="outline" onClick={onClick}>
      <Download aria-hidden="true" strokeWidth={1.75} />
      {t("exportCsv")}
    </Button>
  );
}
