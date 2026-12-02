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

export interface OutstandingPoint {
  label: string;
  outstanding: number;
}

/** Month-end balance of one loan. One line in the brand colour; no gradients. */
export default function OutstandingChart({
  data,
  height = 240,
}: {
  data: OutstandingPoint[];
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
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            tickCount={5}
            width={56}
            domain={[0, "auto"]}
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
            type="linear"
            dataKey="outstanding"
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
