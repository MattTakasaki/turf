"use client";

import { useState } from "react";
import { CATEGORY_LABELS, FeatureCategory } from "@/lib/featureTypes";
import { ParameterDefDTO } from "@/lib/mapTypes";
import {
  createParameterDef,
  updateParameterDef,
  deleteParameterDef,
} from "@/app/actions/map";

const TYPE_LABELS: Record<string, string> = {
  text: "Text",
  number: "Number",
  select: "Dropdown",
  boolean: "Yes/No",
};

function AppliesToPicker({
  value,
  onChange,
}: {
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const all = value.includes("*");
  return (
    <div className="flex flex-wrap gap-1">
      <button
        onClick={() => onChange(["*"])}
        className={`badge ${all ? "bg-accent/20 text-accent ring-1 ring-inset ring-accent/40" : "bg-panel text-muted ring-1 ring-inset ring-line2"}`}
      >
        All
      </button>
      {Object.entries(CATEGORY_LABELS).map(([k, v]) => {
        const on = !all && value.includes(k);
        return (
          <button
            key={k}
            onClick={() => {
              const base = value.filter((x) => x !== "*");
              onChange(on ? base.filter((x) => x !== k) : [...base, k]);
            }}
            className={`badge ${on ? "bg-accent/20 text-accent ring-1 ring-inset ring-accent/40" : "bg-panel text-muted ring-1 ring-inset ring-line2"}`}
          >
            {v}
          </button>
        );
      })}
    </div>
  );
}

function ParamRow({
  p,
  onSaved,
  onDeleted,
}: {
  p: ParameterDefDTO;
  onSaved: (p: ParameterDefDTO) => void;
  onDeleted: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(p.label);
  const [valueType, setValueType] = useState(p.valueType);
  const [unit, setUnit] = useState(p.unit ?? "");
  const [options, setOptions] = useState(p.options.join(", "));
  const [appliesTo, setAppliesTo] = useState<string[]>(p.appliesTo);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const opts = valueType === "select"
        ? options.split(",").map((s) => s.trim()).filter(Boolean)
        : [];
      const res = await updateParameterDef(p.key, {
        label: label.trim() || p.label,
        valueType,
        unit: unit.trim() || null,
        options: opts,
        appliesTo,
      });
      if ("error" in res && res.error) return window.alert(res.error);
      onSaved({ ...p, label: label.trim() || p.label, valueType, unit: unit.trim() || null, options: opts, appliesTo });
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg bg-panel p-2">
      <div className="flex items-center justify-between gap-2">
        <button onClick={() => setOpen((o) => !o)} className="flex-1 text-left text-sm text-ink">
          {p.label}
          <span className="ml-1 text-xs text-faint">
            {TYPE_LABELS[p.valueType]}
            {p.unit ? ` · ${p.unit}` : ""}
            {p.builtin ? " · built-in" : ""}
          </span>
        </button>
        {!p.builtin && (
          <button
            onClick={() => {
              if (window.confirm(`Delete parameter "${p.label}"?`)) {
                deleteParameterDef(p.key);
                onDeleted(p.key);
              }
            }}
            className="text-xs text-faint hover:text-danger"
          >
            ×
          </button>
        )}
      </div>
      {open && (
        <div className="mt-2 space-y-2">
          <input value={label} onChange={(e) => setLabel(e.target.value)} className="w-full" />
          <div className="grid grid-cols-2 gap-2">
            <select value={valueType} onChange={(e) => setValueType(e.target.value)}>
              {Object.entries(TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <input placeholder="Unit (opt)" value={unit} onChange={(e) => setUnit(e.target.value)} />
          </div>
          {valueType === "select" && (
            <input placeholder="Options, comma-separated" value={options} onChange={(e) => setOptions(e.target.value)} className="w-full" />
          )}
          <div>
            <div className="mb-1 text-xs text-muted">Applies to</div>
            <AppliesToPicker value={appliesTo} onChange={setAppliesTo} />
          </div>
          <button onClick={save} disabled={busy} className="btn-primary text-xs">
            {busy ? "…" : "Save"}
          </button>
        </div>
      )}
    </div>
  );
}

export function ParameterManager({
  paramDefs,
  setParamDefs,
}: {
  paramDefs: ParameterDefDTO[];
  setParamDefs: React.Dispatch<React.SetStateAction<ParameterDefDTO[]>>;
}) {
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [valueType, setValueType] = useState("text");
  const [unit, setUnit] = useState("");
  const [options, setOptions] = useState("");
  const [appliesTo, setAppliesTo] = useState<string[]>(["*"]);
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!label.trim()) return;
    setBusy(true);
    try {
      const opts = valueType === "select"
        ? options.split(",").map((s) => s.trim()).filter(Boolean)
        : [];
      const res = await createParameterDef({
        label: label.trim(),
        valueType,
        unit: unit.trim() || null,
        options: opts,
        appliesTo,
      });
      if ("error" in res && res.error) return window.alert(res.error);
      setParamDefs((d) => [...d, res.param as ParameterDefDTO]);
      setLabel("");
      setUnit("");
      setOptions("");
      setAppliesTo(["*"]);
      setAdding(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card p-3">
      <div className="mb-2 flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-wide text-faint">
          Parameter / tag menu
        </div>
        {!adding && (
          <button onClick={() => setAdding(true)} className="text-xs text-accent">+ Add</button>
        )}
      </div>
      <p className="mb-2 text-xs text-faint">
        These tags appear when creating features. Edit or add the ones your crew needs.
      </p>

      {adding && (
        <div className="mb-2 space-y-2 rounded-lg border border-line bg-panel p-2">
          <input placeholder="Label (e.g. Drainage rating)" value={label} onChange={(e) => setLabel(e.target.value)} className="w-full" />
          <div className="grid grid-cols-2 gap-2">
            <select value={valueType} onChange={(e) => setValueType(e.target.value)}>
              {Object.entries(TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <input placeholder="Unit (opt)" value={unit} onChange={(e) => setUnit(e.target.value)} />
          </div>
          {valueType === "select" && (
            <input placeholder="Options, comma-separated" value={options} onChange={(e) => setOptions(e.target.value)} className="w-full" />
          )}
          <div>
            <div className="mb-1 text-xs text-muted">Applies to</div>
            <AppliesToPicker value={appliesTo} onChange={setAppliesTo} />
          </div>
          <div className="flex gap-2">
            <button onClick={add} disabled={busy} className="btn-primary text-xs">{busy ? "…" : "Add"}</button>
            <button onClick={() => setAdding(false)} className="btn-ghost text-xs">Cancel</button>
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        {paramDefs.map((p) => (
          <ParamRow
            key={p.key}
            p={p}
            onSaved={(np) => setParamDefs((d) => d.map((x) => (x.key === np.key ? np : x)))}
            onDeleted={(key) => setParamDefs((d) => d.filter((x) => x.key !== key))}
          />
        ))}
      </div>
    </div>
  );
}
