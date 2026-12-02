"use client";

import { useTranslations } from "next-intl";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useSettings } from "@/lib/settings";

const AXIS = { fontSize: 12, fill: "var(--text-muted)" } as const;

export interface InOutPoint {
  label: string;
  income: number;
  expense: number;
}

/** Grouped bars: in (income green) vs out (neutral grey). No gradients. Colors are CSS tokens. */
export default function InOutChart({
  data,
  height = 240,
}: {
  data: InOutPoint[];
  height?: number;
}) {
  const t = useTranslations("webCharts");
  const { money } = useSettings();
  return (
    <div style={{ height }} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          accessibilityLayer={false}
          data={data}
          margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
          <YAxis
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            tickCount={5}
            width={56}
            tickFormatter={(v: number) => money(v, { compact: true })}
          />
          <Tooltip
            cursor={{ fill: "var(--surface-muted)" }}
            formatter={(v) => money(Number(v ?? 0))}
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 10,
              color: "var(--text)",
            }}
          />
          <Legend />
          <Bar
            dataKey="income"
            name={t("in")}
            fill="var(--income)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="expense"
            name={t("out")}
            fill="var(--outflow)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface NamedValue {
  name: string;
  value: number;
}

/** Horizontal bars for the categories report. */
export function CategoryBarChart({ data }: { data: NamedValue[] }) {
  const { money } = useSettings();
  const height = Math.max(160, data.length * 36 + 24);
  return (
    <div style={{ height }} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          accessibilityLayer={false}
          data={data}
          layout="vertical"
          margin={{ top: 0, right: 16, bottom: 0, left: 0 }}
        >
          <CartesianGrid horizontal={false} stroke="var(--border)" />
          <XAxis
            type="number"
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            tickCount={5}
            tickFormatter={(v: number) => money(v, { compact: true })}
          />
          <YAxis
            type="category"
            dataKey="name"
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            width={110}
          />
          <Tooltip
            cursor={{ fill: "var(--surface-muted)" }}
            formatter={(v) => money(Number(v ?? 0))}
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 10,
              color: "var(--text)",
            }}
          />
          <Bar
            dataKey="value"
            fill="var(--outflow)"
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
