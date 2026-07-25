"use client";

import { useState } from "react";
import { CATEGORY_LABELS, FeatureCategory } from "@/lib/featureTypes";
import { FeatureTypeDTO } from "@/lib/mapTypes";
import { createFeatureType } from "@/app/actions/map";

export function NewFeatureTypeForm({
  onCreated,
  onCancel,
}: {
  onCreated: (ft: FeatureTypeDTO) => void;
  onCancel: () => void;
}) {
  const [label, setLabel] = useState("");
  const [category, setCategory] = useState<FeatureCategory>("surface");
  const [geometry, setGeometry] = useState("polygon");
  const [color, setColor] = useState("#3ddc84");
  const [icon, setIcon] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!label.trim()) return;
    setBusy(true);
    try {
      const res = await createFeatureType({ label: label.trim(), category, geometry, color, icon: icon || null });
      if ("error" in res && res.error) {
        window.alert(res.error);
        return;
      }
      onCreated(res.featureType as FeatureTypeDTO);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 rounded-lg border border-line bg-panel p-2">
      <div className="text-xs font-semibold text-muted">New feature type</div>
      <input placeholder="Label (e.g. Halfway House)" value={label} onChange={(e) => setLabel(e.target.value)} className="w-full" />
      <div className="grid grid-cols-2 gap-2">
        <select value={category} onChange={(e) => setCategory(e.target.value as FeatureCategory)}>
          {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select value={geometry} onChange={(e) => setGeometry(e.target.value)}>
          <option value="polygon">Area (polygon)</option>
          <option value="line">Line</option>
          <option value="point">Point</option>
        </select>
      </div>
      <div className="flex items-center gap-2">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-8 w-12 p-0.5" />
        <input placeholder="Icon emoji (opt)" value={icon} onChange={(e) => setIcon(e.target.value)} className="w-full" maxLength={2} />
      </div>
      <div className="flex gap-2">
        <button onClick={submit} disabled={busy} className="btn-primary text-xs">
          {busy ? "…" : "Create type"}
        </button>
        <button onClick={onCancel} className="btn-ghost text-xs">Cancel</button>
      </div>
    </div>
  );
}
