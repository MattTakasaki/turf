"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChartData, ChartConfig, ChartType, Aggregate } from "@/lib/chartData";
import { getSeries, saveChart } from "@/app/actions/charts";
import { ChartView } from "./ChartView";

export interface BuilderCategory {
  key: string;
  label: string;
  fields: { key: string; label: string; unit: string | null }[]; // numeric only
}

const CHART_TYPES: { key: ChartType; label: string }[] = [
  { key: "line", label: "Line" },
  { key: "area", label: "Area" },
  { key: "bar", label: "Bar" },
  { key: "scatter", label: "Scatter" },
];
const RANGES: { label: string; days: number | null }[] = [
  { label: "7d", days: 7 },
  { label: "30d", days: 30 },
  { label: "90d", days: 90 },
  { label: "1y", days: 365 },
  { label: "All", days: null },
];
const AGGS: Aggregate[] = ["avg", "sum", "min", "max", "last"];

export function ChartBuilder({ categories }: { categories: BuilderCategory[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, startSave] = useTransition();

  const [categoryKey, setCategoryKey] = useState(categories[0]?.key ?? "");
  const [fieldKeys, setFieldKeys] = useState<string[]>([]);
  const [chartType, setChartType] = useState<ChartType>("line");
  const [days, setDays] = useState<number | null>(90);
  const [aggregate, setAggregate] = useState<Aggregate>("avg");
  const [name, setName] = useState("");
  const [preview, setPreview] = useState<ChartData>({ points: [], fields: [] });

  const category = categories.find((c) => c.key === categoryKey);
  const config: ChartConfig = useMemo(
    () => ({ categoryKey, fieldKeys, chartType, days, aggregate }),
    [categoryKey, fieldKeys, chartType, days, aggregate]
  );

  // live preview
  useEffect(() => {
    if (!fieldKeys.length) {
      setPreview({ points: [], fields: [] });
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      const r = await getSeries(config);
      if (!cancelled && r.data) setPreview(r.data);
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [config, fieldKeys.length]);

  function toggleField(k: string) {
    setFieldKeys((fs) => (fs.includes(k) ? fs.filter((x) => x !== k) : [...fs, k]));
  }

  function save() {
    if (!name.trim()) return window.alert("Give the chart a name.");
    if (!fieldKeys.length) return window.alert("Pick at least one metric.");
    startSave(async () => {
      const r = await saveChart(name.trim(), config);
      if (r?.error) window.alert(r.error);
      else {
        setName("");
        setFieldKeys([]);
        setOpen(false);
        router.refresh();
      }
    });
  }

  if (!open) {
    return (
      <button className="btn-primary" onClick={() => setOpen(true)}>
        + Build a custom chart
      </button>
    );
  }

  const pill = (active: boolean) =>
    `rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
      active ? "bg-accent text-accent-contrast" : "bg-panel text-muted hover:bg-panel2"
    }`;

  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Custom chart builder</h3>
        <button onClick={() => setOpen(false)} className="text-xs text-faint hover:text-ink">×</button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        {/* controls */}
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">Category</span>
            <select
              className="w-full min-w-0"
              value={categoryKey}
              onChange={(e) => {
                setCategoryKey(e.target.value);
                setFieldKeys([]);
              }}
            >
              {categories.map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
          </label>

          <div>
            <span className="mb-1 block text-xs font-medium text-muted">Metrics</span>
            {category && category.fields.length ? (
              <div className="max-h-40 space-y-1 overflow-auto rounded-lg border border-line bg-panel/40 p-2">
                {category.fields.map((f) => (
                  <label key={f.key} className="flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" checked={fieldKeys.includes(f.key)} onChange={() => toggleField(f.key)} />
                    {f.label}
                    {f.unit ? <span className="text-faint">({f.unit})</span> : null}
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-xs text-faint">This category has no numeric metrics to chart.</p>
            )}
          </div>

          <div>
            <span className="mb-1 block text-xs font-medium text-muted">Chart type</span>
            <div className="flex flex-wrap gap-1">
              {CHART_TYPES.map((t) => (
                <button key={t.key} onClick={() => setChartType(t.key)} className={pill(chartType === t.key)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1 block text-xs font-medium text-muted">Range</span>
            <div className="flex flex-wrap gap-1">
              {RANGES.map((r) => (
                <button key={r.label} onClick={() => setDays(r.days)} className={pill(days === r.days)}>
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1 block text-xs font-medium text-muted">Aggregate / day</span>
            <div className="flex flex-wrap gap-1">
              {AGGS.map((a) => (
                <button key={a} onClick={() => setAggregate(a)} className={pill(aggregate === a)}>
                  {a}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* preview + save */}
        <div className="space-y-3">
          <ChartView chartType={chartType} data={preview} height={260} />
          <div className="flex flex-wrap items-center gap-2">
            <input
              placeholder="Chart name…"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-w-0 flex-1"
            />
            <button onClick={save} disabled={saving} className="btn-primary">
              {saving ? "Saving…" : "Save chart"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
