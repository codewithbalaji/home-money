"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useSettings } from "@/lib/settings";

const AXIS = { fontSize: 12, fill: "var(--text-muted)" } as const;

export interface NetWorthChartPoint {
  label: string;
  net: number;
}

/** Net worth over the last 12 months: one line in the primary token. The table below is the text version. */
export default function NetWorthChart({
  data,
  name,
  height = 240,
}: {
  data: NetWorthChartPoint[];
  name: string;
  height?: number;
}) {
  const { money } = useSettings();
  return (
    <div style={{ height }} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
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
            width={64}
            tickFormatter={(v: number) => money(v, { compact: true })}
          />
          <Tooltip
            formatter={(v) => money(Number(v ?? 0))}
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 10,
              color: "var(--text)",
            }}
          />
          <Line
            type="monotone"
            dataKey="net"
            name={name}
            stroke="var(--primary)"
            strokeWidth={2}
            dot={{ r: 3, fill: "var(--primary)" }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
