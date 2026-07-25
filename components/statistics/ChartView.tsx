"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { ChartData, ChartType } from "@/lib/chartData";

const AXIS = "#6d7d74";
const GRID = "#26332c";

const tooltipStyle = {
  backgroundColor: "#141b18",
  border: "1px solid #35473c",
  borderRadius: 8,
  color: "#e9f0eb",
  fontSize: 12,
};

export function ChartView({
  chartType,
  data,
  height = 240,
}: {
  chartType: ChartType;
  data: ChartData;
  height?: number;
}) {
  if (!data.points.length || !data.fields.length) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border border-dashed border-line2 text-xs text-faint"
        style={{ height }}
      >
        No data in this range yet.
      </div>
    );
  }

  const common = (
    <>
      <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
      <XAxis dataKey="date" stroke={AXIS} tick={{ fontSize: 11, fill: AXIS }} tickMargin={6} minTickGap={20} />
      <YAxis stroke={AXIS} tick={{ fontSize: 11, fill: AXIS }} width={40} />
      <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: GRID, fill: "rgba(255,255,255,0.03)" }} />
      <Legend wrapperStyle={{ fontSize: 12, color: "#9db0a5" }} />
    </>
  );

  return (
    <ResponsiveContainer width="100%" height={height}>
      {chartType === "area" ? (
        <AreaChart data={data.points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <defs>
            {data.fields.map((f) => (
              <linearGradient key={f.key} id={`grad-${f.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={f.color} stopOpacity={0.5} />
                <stop offset="100%" stopColor={f.color} stopOpacity={0.05} />
              </linearGradient>
            ))}
          </defs>
          {common}
          {data.fields.map((f) => (
            <Area
              key={f.key}
              type="monotone"
              dataKey={f.key}
              name={f.label}
              stroke={f.color}
              strokeWidth={2}
              fill={`url(#grad-${f.key})`}
              connectNulls
              dot={false}
            />
          ))}
        </AreaChart>
      ) : chartType === "bar" ? (
        <BarChart data={data.points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          {common}
          {data.fields.map((f) => (
            <Bar key={f.key} dataKey={f.key} name={f.label} fill={f.color} radius={[3, 3, 0, 0]} />
          ))}
        </BarChart>
      ) : (
        <LineChart data={data.points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          {common}
          {data.fields.map((f) => (
            <Line
              key={f.key}
              type="monotone"
              dataKey={f.key}
              name={f.label}
              stroke={f.color}
              strokeWidth={chartType === "scatter" ? 0 : 2}
              dot={chartType === "scatter" ? { r: 3, fill: f.color } : false}
              activeDot={{ r: 4 }}
              connectNulls
            />
          ))}
        </LineChart>
      )}
    </ResponsiveContainer>
  );
}
