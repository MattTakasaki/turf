"use client";

import { useEffect, useState } from "react";
import { getFilteredRecords, ExplorerRow } from "@/app/actions/charts";
import { Chip } from "@/components/ui";

interface FieldMeta {
  key: string;
  label: string;
  unit: string | null;
  valueType: string;
  ratingMax: number | null;
}

const RANGES: { label: string; days: number | null }[] = [
  { label: "7d", days: 7 },
  { label: "30d", days: 30 },
  { label: "90d", days: 90 },
  { label: "1y", days: 365 },
  { label: "All", days: null },
];

function fmt(f: FieldMeta, v: unknown): string {
  if (v === undefined || v === null || v === "") return "";
  if (f.valueType === "boolean") return v ? "Yes" : "No";
  if (f.valueType === "rating") return `${v}/${f.ratingMax ?? 10}`;
  return String(v);
}

export function DataExplorer({
  categories,
  fieldsByCategory,
}: {
  categories: { key: string; label: string }[];
  fieldsByCategory: Record<string, FieldMeta[]>;
}) {
  const [categoryKey, setCategoryKey] = useState(categories[0]?.key ?? "");
  const [days, setDays] = useState<number | null>(90);
  const [rows, setRows] = useState<ExplorerRow[]>([]);
  const [loading, setLoading] = useState(false);

  const fields = fieldsByCategory[categoryKey] ?? [];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getFilteredRecords(categoryKey, days).then((r) => {
      if (!cancelled) {
        setRows(r.rows ?? []);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [categoryKey, days]);

  const pill = (active: boolean) =>
    `rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
      active ? "bg-accent text-accent-contrast" : "bg-panel text-muted hover:bg-panel2"
    }`;

  return (
    <div className="card p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-ink">Data explorer</h3>
        <div className="flex flex-wrap items-center gap-2">
          <select className="min-w-0 max-w-[12rem]" value={categoryKey} onChange={(e) => setCategoryKey(e.target.value)}>
            {categories.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
          <div className="flex gap-1">
            {RANGES.map((r) => (
              <button key={r.label} onClick={() => setDays(r.days)} className={pill(days === r.days)}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-2 text-xs text-faint">
        {loading ? "Loading…" : `${rows.length} data point${rows.length === 1 ? "" : "s"}`}
      </div>

      {rows.length === 0 && !loading ? (
        <div className="rounded-lg border border-dashed border-line2 p-6 text-center text-xs text-faint">
          No data points in this range.
        </div>
      ) : (
        <div className="max-h-[28rem] overflow-auto rounded-lg border border-line">
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 bg-panel">
              <tr>
                <th className="whitespace-nowrap p-2 text-left font-medium text-faint">Date</th>
                <th className="whitespace-nowrap p-2 text-left font-medium text-faint">Location</th>
                {fields.map((f) => (
                  <th key={f.key} className="whitespace-nowrap p-2 text-left font-medium text-faint">
                    {f.label}
                    {f.unit ? <span className="text-faint/70"> ({f.unit})</span> : null}
                  </th>
                ))}
                <th className="whitespace-nowrap p-2 text-left font-medium text-faint">Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-line align-top">
                  <td className="whitespace-nowrap p-2 font-medium text-ink">
                    {r.recordedAt}
                    {r.source !== "MANUAL" && <span className="ml-1 text-[0.65rem] text-faint">({r.source.toLowerCase()})</span>}
                  </td>
                  <td className="whitespace-nowrap p-2">
                    {r.locationLabel === "Course" ? <span className="text-faint">Course</span> : <Chip>{r.locationLabel}</Chip>}
                  </td>
                  {fields.map((f) => (
                    <td key={f.key} className="whitespace-nowrap p-2 text-muted">{fmt(f, r.values[f.key])}</td>
                  ))}
                  <td className="max-w-[14rem] p-2 text-muted">{r.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
