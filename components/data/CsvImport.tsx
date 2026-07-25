"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { importRecords, ImportRow } from "@/app/actions/data";
import { MetricFieldDTO } from "@/lib/dataTypes";

// Minimal CSV parser handling quoted fields and commas within quotes.
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = false;
      } else cur += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\r") { /* skip */ }
    else if (c === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

const DATE = "__date__";
const NOTES = "__notes__";
const IGNORE = "__ignore__";

function normDate(s: string): string | null {
  const t = s.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  const d = new Date(t);
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

export function CsvImport({
  categoryKey,
  categoryLabel,
  fields,
}: {
  categoryKey: string;
  categoryLabel: string;
  fields: MetricFieldDTO[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<string[]>([]); // per-column target key
  const [msg, setMsg] = useState<string | null>(null);

  function onFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsv(String(reader.result));
      if (parsed.length < 2) {
        window.alert("CSV needs a header row and at least one data row.");
        return;
      }
      const hdr = parsed[0].map((h) => h.trim());
      const body = parsed.slice(1);
      // auto-map: header -> field by label (case-insensitive), detect date column
      const byLabel = new Map(fields.map((f) => [f.label.toLowerCase(), f.key]));
      const map = hdr.map((h) => {
        const lo = h.toLowerCase();
        if (lo === "date" || lo === "recorded" || lo === "recordedat" || lo.includes("date"))
          return DATE;
        if (lo === "notes" || lo === "note") return NOTES;
        return byLabel.get(lo) ?? IGNORE;
      });
      // ensure exactly one date column
      if (!map.includes(DATE)) map[0] = DATE;
      setHeaders(hdr);
      setRows(body);
      setMapping(map);
      setMsg(null);
    };
    reader.readAsText(file);
  }

  function setMap(i: number, val: string) {
    setMapping((m) => m.map((x, idx) => (idx === i ? val : x)));
  }

  function doImport() {
    const dateCol = mapping.indexOf(DATE);
    if (dateCol < 0) {
      window.alert("Choose which column is the Date.");
      return;
    }
    const fieldByKey = new Map(fields.map((f) => [f.key, f]));
    const out: ImportRow[] = [];
    let skipped = 0;
    for (const r of rows) {
      const dstr = normDate(r[dateCol] ?? "");
      if (!dstr) { skipped++; continue; }
      const values: Record<string, unknown> = {};
      let notes: string | null = null;
      mapping.forEach((target, i) => {
        const raw = (r[i] ?? "").trim();
        if (!raw) return;
        if (target === DATE || target === IGNORE) return;
        if (target === NOTES) { notes = raw; return; }
        const f = fieldByKey.get(target);
        if (!f) return;
        if (f.valueType === "number" || f.valueType === "rating") {
          const n = Number(raw);
          if (!isNaN(n)) values[target] = n;
        } else if (f.valueType === "boolean") {
          values[target] = /^(true|yes|y|1|x)$/i.test(raw);
        } else {
          values[target] = raw;
        }
      });
      out.push({ recordedAt: dstr, values, notes });
    }
    if (!out.length) {
      window.alert("No valid rows found (check the Date column).");
      return;
    }
    start(async () => {
      const res = await importRecords(categoryKey, out);
      if (res?.error) window.alert(res.error);
      else {
        setMsg(`Imported ${res.count} rows${skipped ? `, skipped ${skipped} (bad/blank date)` : ""}.`);
        setHeaders([]);
        setRows([]);
        setMapping([]);
        router.refresh();
      }
    });
  }

  function downloadTemplate() {
    const cols = ["Date", ...fields.map((f) => f.label), "Notes"];
    const csv = cols.map((c) => (c.includes(",") ? `"${c}"` : c)).join(",") + "\n";
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${categoryKey}_template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!open) {
    return (
      <button className="btn-secondary" onClick={() => setOpen(true)}>
        Import CSV
      </button>
    );
  }

  return (
    <div className="card space-y-3 p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Import {categoryLabel} CSV</h3>
        <button onClick={() => setOpen(false)} className="text-xs text-faint hover:text-ink">×</button>
      </div>
      <p className="text-xs text-muted">
        A dated list: one row per entry, a <b>Date</b> column plus a column per field.
        Columns are auto-matched to fields by name; adjust below.
      </p>
      <div className="flex flex-wrap gap-2">
        <label className="btn-secondary cursor-pointer">
          Choose file
          <input type="file" accept=".csv,text/csv" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.currentTarget.value = ""; }} />
        </label>
        <button onClick={downloadTemplate} className="btn-ghost">Download template</button>
      </div>

      {msg && <div className="rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-accent">{msg}</div>}

      {headers.length > 0 && (
        <>
          <div className="max-h-56 overflow-auto rounded-lg border border-line">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-panel">
                <tr>
                  {headers.map((h, i) => (
                    <th key={i} className="p-1.5 text-left">
                      <div className="mb-1 truncate text-faint" title={h}>{h || `col ${i + 1}`}</div>
                      <select value={mapping[i]} onChange={(e) => setMap(i, e.target.value)} className="w-full min-w-[7rem]">
                        <option value={IGNORE}>— ignore —</option>
                        <option value={DATE}>Date</option>
                        <option value={NOTES}>Notes</option>
                        {fields.map((f) => (
                          <option key={f.key} value={f.key}>{f.label}</option>
                        ))}
                      </select>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((r, ri) => (
                  <tr key={ri} className="border-t border-line">
                    {headers.map((_, ci) => (
                      <td key={ci} className="max-w-[10rem] truncate p-1.5 text-muted">{r[ci]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={doImport} disabled={pending} className="btn-primary">
              {pending ? "Importing…" : `Import ${rows.length} rows`}
            </button>
            <span className="text-xs text-faint">Previewing first 5 of {rows.length}</span>
          </div>
        </>
      )}
    </div>
  );
}
