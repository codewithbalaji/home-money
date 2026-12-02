import type { ReactNode } from "react";

import { CsvButton } from "@/components/reports/csv-button";
import { Card } from "@/components/ui/card";
import type { CsvTable } from "@/lib/reports-data";

/** Card holding a report's full table with its Export CSV button (exports exactly these numbers). */
export function TableCard({
  title,
  csv,
  filename,
  textCols = [0],
  extra,
  children,
}: {
  title?: string;
  csv: CsvTable;
  filename: string;
  textCols?: number[];
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {title ? <h2 className="text-section font-semibold">{title}</h2> : <span />}
        <div className="flex flex-wrap items-center gap-3">
          {extra}
          <CsvButton filename={filename} header={csv.header} rows={csv.rows} textCols={textCols} />
        </div>
      </div>
      {children}
    </Card>
  );
}
