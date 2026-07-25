"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createRecord } from "@/app/actions/data";
import { MetricFieldDTO, LocationHoleDTO, LocationAreaDTO } from "@/lib/dataTypes";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export function DataEntryForm({
  categoryKey,
  categoryLabel,
  fields,
  holes,
  areas,
}: {
  categoryKey: string;
  categoryLabel: string;
  fields: MetricFieldDTO[];
  holes: LocationHoleDTO[];
  areas: LocationAreaDTO[];
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [date, setDate] = useState(todayStr());
  const [scope, setScope] = useState("COURSE");
  const [holeId, setHoleId] = useState("");
  const [areaId, setAreaId] = useState("");
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [notes, setNotes] = useState("");

  function reset() {
    setValues({});
    setNotes("");
    setDate(todayStr());
    setScope("COURSE");
    setHoleId("");
    setAreaId("");
  }

  function setV(key: string, v: unknown) {
    setValues((p) => ({ ...p, [key]: v }));
  }

  function submit() {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(values)) {
      if (v !== "" && v !== null && v !== undefined) cleaned[k] = v;
    }
    start(async () => {
      const r = await createRecord({
        categoryKey,
        recordedAt: date,
        scope,
        holeId: scope === "HOLE" ? holeId || null : null,
        courseAreaId: scope === "AREA" ? areaId || null : null,
        values: cleaned,
        notes: notes || null,
      });
      if (r?.error) window.alert(r.error);
      else {
        reset();
        setOpen(false);
        router.refresh();
      }
    });
  }

  if (!open) {
    return (
      <button className="btn-primary" onClick={() => setOpen(true)}>
        + Add {categoryLabel} entry
      </button>
    );
  }

  const lbl = "mb-1 block text-xs font-medium text-muted";

  return (
    <form ref={formRef} onSubmit={(e) => { e.preventDefault(); submit(); }} className="card space-y-4 p-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <label>
          <span className={lbl}>Date *</span>
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="w-full min-w-0" />
        </label>
        <label>
          <span className={lbl}>Applies to</span>
          <select value={scope} onChange={(e) => setScope(e.target.value)} className="w-full min-w-0">
            <option value="COURSE">Course-wide</option>
            <option value="HOLE">Specific hole</option>
            <option value="AREA">Course area</option>
          </select>
        </label>
        {scope === "HOLE" && (
          <label>
            <span className={lbl}>Hole</span>
            <select value={holeId} onChange={(e) => setHoleId(e.target.value)} className="w-full min-w-0">
              <option value="">— Hole —</option>
              {holes.map((h) => (
                <option key={h.id} value={h.id}>{h.sectionName} · {h.label}</option>
              ))}
            </select>
          </label>
        )}
        {scope === "AREA" && (
          <label>
            <span className={lbl}>Area</span>
            <select value={areaId} onChange={(e) => setAreaId(e.target.value)} className="w-full min-w-0">
              <option value="">— Area —</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map((f) => (
          <label key={f.key} className="min-w-0">
            <span className={lbl}>
              {f.label}
              {f.unit ? <span className="text-faint"> ({f.unit})</span> : null}
            </span>
            <FieldInput field={f} value={values[f.key]} onChange={(v) => setV(f.key, v)} />
          </label>
        ))}
      </div>

      <label className="block">
        <span className={lbl}>Notes</span>
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full min-w-0" />
      </label>

      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Saving…" : "Save entry"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost">Cancel</button>
      </div>
    </form>
  );
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: MetricFieldDTO;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const cls = "w-full min-w-0";
  switch (field.valueType) {
    case "number":
      return (
        <input
          type="number"
          step="any"
          className={cls}
          value={(value as number) ?? ""}
          onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
        />
      );
    case "longtext":
      return (
        <textarea
          rows={2}
          className={cls}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "select":
      return (
        <select className={cls} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">—</option>
          {field.options.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      );
    case "rating": {
      const max = field.ratingMax ?? 10;
      return (
        <select className={cls} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}>
          <option value="">—</option>
          {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>{n} / {max}</option>
          ))}
        </select>
      );
    }
    case "boolean":
      return (
        <div className="pt-1.5">
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
          />
        </div>
      );
    case "date":
      return (
        <input type="date" className={cls} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />
      );
    default:
      return (
        <input className={cls} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />
      );
  }
}
