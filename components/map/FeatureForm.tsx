"use client";

import { useMemo, useState } from "react";
import { SectionDTO, ParameterDefDTO } from "@/lib/mapTypes";
import { createParameterDef } from "@/app/actions/map";

export interface FeatureFormValues {
  name: string;
  holeId: string | null;
  properties: Record<string, unknown>;
}

export function FeatureForm({
  typeLabel,
  category,
  sections,
  paramDefs,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  onAddParam,
}: {
  typeLabel: string;
  category: string;
  sections: SectionDTO[];
  paramDefs: ParameterDefDTO[];
  initial: FeatureFormValues;
  submitLabel: string;
  onSubmit: (v: FeatureFormValues) => void;
  onCancel: () => void;
  onAddParam: (p: ParameterDefDTO) => void;
}) {
  const [name, setName] = useState(initial.name);
  const [props, setProps] = useState<Record<string, unknown>>(initial.properties);

  const initialSectionId = useMemo(() => {
    if (!initial.holeId) return "";
    for (const s of sections) if (s.holes.some((h) => h.id === initial.holeId)) return s.id;
    return "";
  }, [initial.holeId, sections]);
  const [sectionId, setSectionId] = useState(initialSectionId);
  const [holeId, setHoleId] = useState<string>(initial.holeId ?? "");

  const [addingParam, setAddingParam] = useState(false);
  const [npLabel, setNpLabel] = useState("");
  const [npType, setNpType] = useState("text");
  const [npOptions, setNpOptions] = useState("");
  const [npUnit, setNpUnit] = useState("");
  const [savingParam, setSavingParam] = useState(false);

  const applicable = paramDefs.filter(
    (p) => p.appliesTo.includes("*") || p.appliesTo.includes(category)
  );
  const holes = sections.find((s) => s.id === sectionId)?.holes ?? [];

  function setProp(key: string, val: unknown) {
    setProps((p) => ({ ...p, [key]: val }));
  }

  async function addCustomParam() {
    if (!npLabel.trim()) return;
    setSavingParam(true);
    try {
      const options = npType === "select"
        ? npOptions.split(",").map((s) => s.trim()).filter(Boolean)
        : [];
      const res = await createParameterDef({
        label: npLabel.trim(),
        valueType: npType,
        unit: npUnit.trim() || null,
        options,
        appliesTo: ["*"],
      });
      if ("error" in res && res.error) {
        window.alert(res.error);
        return;
      }
      onAddParam(res.param as ParameterDefDTO);
      setNpLabel("");
      setNpOptions("");
      setNpUnit("");
      setAddingParam(false);
    } finally {
      setSavingParam(false);
    }
  }

  function submit() {
    if (!name.trim()) {
      window.alert("Name is required.");
      return;
    }
    // strip empty values
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(props)) {
      if (v !== "" && v !== null && v !== undefined) cleaned[k] = v;
    }
    onSubmit({ name: name.trim(), holeId: holeId || null, properties: cleaned });
  }

  const lbl = "mb-1 block text-xs font-medium text-muted";

  return (
    <div className="space-y-3">
      <label className="block">
        <span className={lbl}>Name *</span>
        <input value={name} onChange={(e) => setName(e.target.value)} className="w-full" autoFocus />
      </label>

      <div>
        <span className={lbl}>Course location (optional)</span>
        <div className="grid grid-cols-2 gap-2">
          <select
            className="w-full min-w-0"
            value={sectionId}
            onChange={(e) => {
              setSectionId(e.target.value);
              setHoleId("");
            }}
          >
            <option value="">— Section —</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select className="w-full min-w-0" value={holeId} onChange={(e) => setHoleId(e.target.value)} disabled={!sectionId}>
            <option value="">— Hole —</option>
            {holes.map((h) => (
              <option key={h.id} value={h.id}>{h.label}</option>
            ))}
          </select>
        </div>
      </div>

      {applicable.length > 0 && (
        <div className="space-y-2">
          <span className={lbl}>Parameters</span>
          {applicable.map((p) => (
            <label key={p.key} className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-2">
              <span className="truncate text-xs text-muted" title={p.label}>
                {p.label}
                {p.unit ? ` (${p.unit})` : ""}
              </span>
              {p.valueType === "select" ? (
                <select
                  className="w-full min-w-0"
                  value={(props[p.key] as string) ?? ""}
                  onChange={(e) => setProp(p.key, e.target.value)}
                >
                  <option value="">—</option>
                  {p.options.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              ) : p.valueType === "number" ? (
                <input
                  type="number"
                  className="w-full min-w-0"
                  value={(props[p.key] as number) ?? ""}
                  onChange={(e) =>
                    setProp(p.key, e.target.value === "" ? "" : Number(e.target.value))
                  }
                />
              ) : p.valueType === "boolean" ? (
                <input
                  type="checkbox"
                  className="justify-self-start"
                  checked={Boolean(props[p.key])}
                  onChange={(e) => setProp(p.key, e.target.checked)}
                />
              ) : (
                <input
                  className="w-full min-w-0"
                  value={(props[p.key] as string) ?? ""}
                  onChange={(e) => setProp(p.key, e.target.value)}
                />
              )}
            </label>
          ))}
        </div>
      )}

      {addingParam ? (
        <div className="space-y-2 rounded-lg border border-line bg-panel p-2">
          <div className="text-xs font-semibold text-muted">New custom parameter</div>
          <input placeholder="Label (e.g. Slope %)" value={npLabel} onChange={(e) => setNpLabel(e.target.value)} className="w-full" />
          <div className="grid grid-cols-2 gap-2">
            <select className="w-full min-w-0" value={npType} onChange={(e) => setNpType(e.target.value)}>
              <option value="text">Text</option>
              <option value="number">Number</option>
              <option value="select">Dropdown</option>
              <option value="boolean">Yes/No</option>
            </select>
            <input className="w-full min-w-0" placeholder="Unit (opt)" value={npUnit} onChange={(e) => setNpUnit(e.target.value)} />
          </div>
          {npType === "select" && (
            <input placeholder="Options, comma-separated" value={npOptions} onChange={(e) => setNpOptions(e.target.value)} className="w-full" />
          )}
          <div className="flex gap-2">
            <button onClick={addCustomParam} disabled={savingParam} className="btn-primary text-xs">
              {savingParam ? "…" : "Add parameter"}
            </button>
            <button onClick={() => setAddingParam(false)} className="btn-ghost text-xs">Cancel</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setAddingParam(true)} className="text-xs text-accent">
          + Add custom parameter
        </button>
      )}

      <div className="flex gap-2 pt-1">
        <button onClick={submit} className="btn-primary">{submitLabel}</button>
        <button onClick={onCancel} className="btn-ghost">Cancel</button>
      </div>
    </div>
  );
}
