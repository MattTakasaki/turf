"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// The map editor keeps its own client state and persists through these actions
// WITHOUT revalidating the route — so drawing never remounts/re-centers the map.

async function requireManager() {
  const user = await getCurrentUser();
  return user?.isManager ? user : null;
}

export interface NewFeatureInput {
  mapId: string;
  typeKey: string;
  name: string;
  geometry: string; // GeoJSON geometry JSON string
  layerId?: string | null;
  properties?: string;
  holeId?: string | null;
}

export async function createFeature(input: NewFeatureInput) {
  if (!(await requireManager())) return { error: "Manager only." };
  const f = await prisma.mapFeature.create({
    data: {
      mapId: input.mapId,
      typeKey: input.typeKey,
      name: input.name,
      geometry: input.geometry,
      layerId: input.layerId ?? null,
      properties: input.properties ?? "{}",
      holeId: input.holeId ?? null,
    },
  });
  return { ok: true, id: f.id };
}

export async function updateFeatureGeometry(id: string, geometry: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.mapFeature.update({ where: { id }, data: { geometry } });
  return { ok: true };
}

export async function updateFeature(
  id: string,
  data: {
    name?: string;
    typeKey?: string;
    layerId?: string | null;
    properties?: string;
    holeId?: string | null;
  }
) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.mapFeature.update({ where: { id }, data });
  return { ok: true };
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

async function uniqueKey(base: string, exists: (k: string) => Promise<boolean>) {
  const root = base || "item";
  let key = root;
  let i = 2;
  while (await exists(key)) key = `${root}_${i++}`;
  return key;
}

// --- Feature types (the plot palette taxonomy) ---------------------------

export async function createFeatureType(input: {
  label: string;
  category: string;
  geometry: string; // polygon | line | point
  color: string;
  icon?: string | null;
}) {
  if (!(await requireManager())) return { error: "Manager only." };
  const label = input.label.trim();
  if (!label) return { error: "Label is required." };
  const key = await uniqueKey(slugify(label), async (k) =>
    Boolean(await prisma.featureType.findUnique({ where: { key: k } }))
  );
  const max = await prisma.featureType.aggregate({ _max: { sortOrder: true } });
  const ft = await prisma.featureType.create({
    data: {
      key,
      label,
      category: input.category,
      geometry: input.geometry,
      color: input.color,
      icon: input.icon || null,
      sortOrder: (max._max.sortOrder ?? 0) + 1,
    },
  });
  return {
    ok: true,
    featureType: {
      key: ft.key,
      label: ft.label,
      category: ft.category,
      geometry: ft.geometry,
      color: ft.color,
      icon: ft.icon,
    },
  };
}

// --- Parameter definitions (the optional tag/param menu schema) ----------

export async function createParameterDef(input: {
  label: string;
  valueType: string; // text | number | select | boolean
  unit?: string | null;
  options?: string[];
  appliesTo?: string[];
}) {
  if (!(await requireManager())) return { error: "Manager only." };
  const label = input.label.trim();
  if (!label) return { error: "Label is required." };
  const key = await uniqueKey(slugify(label), async (k) =>
    Boolean(await prisma.parameterDef.findUnique({ where: { key: k } }))
  );
  const max = await prisma.parameterDef.aggregate({ _max: { sortOrder: true } });
  const p = await prisma.parameterDef.create({
    data: {
      key,
      label,
      valueType: input.valueType,
      unit: input.unit || null,
      options: JSON.stringify(input.options ?? []),
      appliesTo: JSON.stringify(input.appliesTo ?? ["*"]),
      sortOrder: (max._max.sortOrder ?? 0) + 1,
    },
  });
  return {
    ok: true,
    param: {
      key: p.key,
      label: p.label,
      valueType: p.valueType,
      unit: p.unit,
      options: input.options ?? [],
      appliesTo: input.appliesTo ?? ["*"],
      builtin: false,
    },
  };
}

export async function updateParameterDef(
  key: string,
  data: {
    label?: string;
    valueType?: string;
    unit?: string | null;
    options?: string[];
    appliesTo?: string[];
  }
) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.parameterDef.update({
    where: { key },
    data: {
      ...(data.label !== undefined ? { label: data.label } : {}),
      ...(data.valueType !== undefined ? { valueType: data.valueType } : {}),
      ...(data.unit !== undefined ? { unit: data.unit || null } : {}),
      ...(data.options !== undefined ? { options: JSON.stringify(data.options) } : {}),
      ...(data.appliesTo !== undefined ? { appliesTo: JSON.stringify(data.appliesTo) } : {}),
    },
  });
  return { ok: true };
}

export async function deleteParameterDef(key: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.parameterDef.delete({ where: { key } });
  return { ok: true };
}

export async function deleteFeature(id: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.mapFeature.delete({ where: { id } });
  return { ok: true };
}

export async function updateMapConfig(
  mapId: string,
  data: { baseLayer?: string; gridOn?: boolean; centerLat?: number; centerLng?: number; zoom?: number }
) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.courseMap.update({ where: { id: mapId }, data });
  return { ok: true };
}

export async function setLayerVisible(id: string, visible: boolean) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.mapLayer.update({ where: { id }, data: { visible } });
  return { ok: true };
}

export async function addOverlay(input: {
  mapId: string;
  name: string;
  url: string;
  southLat: number;
  westLng: number;
  northLat: number;
  eastLng: number;
}) {
  if (!(await requireManager())) return { error: "Manager only." };
  const o = await prisma.mapImageOverlay.create({ data: input });
  return { ok: true, id: o.id };
}

export async function updateOverlay(
  id: string,
  data: {
    opacity?: number;
    visible?: boolean;
    southLat?: number;
    westLng?: number;
    northLat?: number;
    eastLng?: number;
  }
) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.mapImageOverlay.update({ where: { id }, data });
  return { ok: true };
}

export async function deleteOverlay(id: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.mapImageOverlay.delete({ where: { id } });
  return { ok: true };
}
