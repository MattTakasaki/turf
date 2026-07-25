// Client-safe chart types + the pure series builder (no DB access here).

export type ChartType = "line" | "area" | "bar" | "scatter";
export type Aggregate = "avg" | "sum" | "min" | "max" | "last";

export interface ChartConfig {
  categoryKey: string;
  fieldKeys: string[];
  chartType: ChartType;
  days: number | null; // last N days; null = all time
  aggregate: Aggregate;
}

export interface SeriesFieldMeta {
  key: string;
  label: string;
  unit: string | null;
  color: string;
}

export interface ChartData {
  points: Record<string, number | string | null>[]; // each has {date, [fieldKey]: number|null}
  fields: SeriesFieldMeta[];
}

export const CHART_COLORS = [
  "#3ddc84",
  "#38bdf8",
  "#f59e0b",
  "#a855f7",
  "#f43f5e",
  "#22d3ee",
  "#84cc16",
  "#fb923c",
];

function aggregate(arr: number[], mode: Aggregate): number {
  if (mode === "sum") return arr.reduce((a, b) => a + b, 0);
  if (mode === "min") return Math.min(...arr);
  if (mode === "max") return Math.max(...arr);
  if (mode === "last") return arr[arr.length - 1];
  return arr.reduce((a, b) => a + b, 0) / arr.length; // avg
}

export function buildSeries(
  records: { date: string; values: Record<string, unknown> }[],
  fields: { key: string; label: string; unit: string | null }[],
  mode: Aggregate = "avg"
): ChartData {
  const dateMap = new Map<string, Map<string, number[]>>();
  for (const r of records) {
    let m = dateMap.get(r.date);
    if (!m) {
      m = new Map();
      dateMap.set(r.date, m);
    }
    for (const f of fields) {
      const raw = r.values[f.key];
      const n =
        typeof raw === "number"
          ? raw
          : raw != null && raw !== "" && !isNaN(Number(raw))
            ? Number(raw)
            : null;
      if (n != null) {
        let arr = m.get(f.key);
        if (!arr) {
          arr = [];
          m.set(f.key, arr);
        }
        arr.push(n);
      }
    }
  }
  const dates = [...dateMap.keys()].sort();
  const points = dates.map((date) => {
    const m = dateMap.get(date)!;
    const pt: Record<string, number | string | null> = { date };
    for (const f of fields) {
      const arr = m.get(f.key);
      pt[f.key] = arr && arr.length ? Math.round(aggregate(arr, mode) * 100) / 100 : null;
    }
    return pt;
  });
  const meta: SeriesFieldMeta[] = fields.map((f, i) => ({
    key: f.key,
    label: f.label,
    unit: f.unit ?? null,
    color: CHART_COLORS[i % CHART_COLORS.length],
  }));
  return { points, fields: meta };
}
