"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useSettings } from "@/lib/settings";

const AXIS = { fontSize: 12, fill: "var(--text-muted)" } as const;
const TIP = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  color: "var(--text)",
} as const;

/** Category palette tokens, in order. Flat fills only. */
const PALETTE = [
  "var(--cat-home)",
  "var(--cat-food)",
  "var(--cat-transport)",
  "var(--cat-loans)",
  "var(--cat-education)",
  "var(--cat-personal)",
  "var(--cat-health)",
  "var(--cat-functions)",
];

export interface Stack {
  key: string;
  name: string;
}

/** Stacked bars: one bar per `label`, one segment per stack. `other` (grey) is added when set. */
export function StackedBarChart({
  rows,
  stacks,
  otherLabel,
  height = 280,
}: {
  rows: Record<string, number | string>[];
  stacks: Stack[];
  otherLabel?: string;
  height?: number;
}) {
  const { money } = useSettings();
  return (
    <div style={{ height }} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          accessibilityLayer={false}
          data={rows}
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
            contentStyle={TIP}
          />
          <Legend />
          {stacks.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.name}
              stackId="a"
              fill={PALETTE[i % PALETTE.length]}
              isAnimationActive={false}
            />
          ))}
          {otherLabel ? (
            <Bar
              dataKey="other"
              name={otherLabel}
              stackId="a"
              fill="var(--outflow)"
              isAnimationActive={false}
            />
          ) : null}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** One line per debt (outstanding by month end). */
export function DebtLineChart({
  rows,
  series,
  height = 280,
}: {
  rows: Record<string, number | string>[];
  series: Stack[];
  height?: number;
}) {
  const { money } = useSettings();
  return (
    <div style={{ height }} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          accessibilityLayer={false}
          data={rows}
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
          <Tooltip formatter={(v) => money(Number(v ?? 0))} contentStyle={TIP} />
          <Legend />
          {series.map((s, i) => (
            <Line
              key={s.key}
              dataKey={s.key}
              name={s.name}
              type="monotone"
              stroke={PALETTE[i % PALETTE.length]}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
