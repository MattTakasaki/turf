"use server";

import type { FeatureGeometry, ValueType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { requireOrgId } from "@/lib/tenant";

// The map editor keeps its own client state and persists through these actions
// WITHOUT revalidating the route — so drawing never remounts/re-centers the map.
//
// The client contract is unchanged: geometry/properties still travel as JSON
// strings. They are parsed here at the boundary because the columns are now
// real JSONB, which keeps the map components untouched.

async function requireManager() {
  const user = await getCurrentUser();
  return user?.isManager ? user : null;
}

function parseJson(s: string | undefined, fallback: unknown) {
  if (!s) return fallback;
  try {
    return JSON.parse(s);
  } catch {
    return fallback;
  }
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
  const orgId = await requireOrgId();
  // typeKey comes from the palette; resolve it to the org's FeatureType row so
  // the stored feature holds a real foreign key.
  const ft = await prisma.featureType.findUnique({
    where: { orgId_key: { orgId, key: input.typeKey } },
    select: { id: true },
  });
  if (!ft) return { error: `Unknown feature type "${input.typeKey}".` };

  const f = await prisma.mapFeature.create({
    data: {
      mapId: input.mapId,
      featureTypeId: ft.id,
      name: input.name,
      geometry: parseJson(input.geometry, {}),
      layerId: input.layerId ?? null,
      properties: parseJson(input.properties, {}),
      holeId: input.holeId ?? null,
    },
  });
  return { ok: true, id: f.id };
}

export async function updateFeatureGeometry(id: string, geometry: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.mapFeature.update({
    where: { id },
    data: { geometry: parseJson(geometry, {}) },
  });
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
  const orgId = await requireOrgId();

  let featureTypeId: string | undefined;
  if (data.typeKey !== undefined) {
    const ft = await prisma.featureType.findUnique({
      where: { orgId_key: { orgId, key: data.typeKey } },
      select: { id: true },
    });
    if (!ft) return { error: `Unknown feature type "${data.typeKey}".` };
    featureTypeId = ft.id;
  }

  await prisma.mapFeature.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(featureTypeId !== undefined ? { featureTypeId } : {}),
      ...(data.layerId !== undefined ? { layerId: data.layerId } : {}),
      ...(data.holeId !== undefined ? { holeId: data.holeId } : {}),
      ...(data.properties !== undefined
        ? { properties: parseJson(data.properties, {}) }
        : {}),
    },
  });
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

// --- Feature types (the plot palette taxonomy, org-scoped) ---------------

export async function createFeatureType(input: {
  label: string;
  category: string;
  geometry: string; // polygon | line | point
  color: string;
  icon?: string | null;
}) {
  if (!(await requireManager())) return { error: "Manager only." };
  const orgId = await requireOrgId();
  const label = input.label.trim();
  if (!label) return { error: "Label is required." };

  const key = await uniqueKey(slugify(label), async (k) =>
    Boolean(
      await prisma.featureType.findUnique({ where: { orgId_key: { orgId, key: k } } })
    )
  );
  const max = await prisma.featureType.aggregate({
    where: { orgId },
    _max: { sortOrder: true },
  });
  const ft = await prisma.featureType.create({
    data: {
      orgId,
      key,
      label,
      category: input.category,
      geometry: input.geometry as FeatureGeometry,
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

// --- Parameter definitions (optional tag/param menu schema, org-scoped) ---

export async function createParameterDef(input: {
  label: string;
  valueType: string; // text | number | select | boolean
  unit?: string | null;
  options?: string[];
  appliesTo?: string[];
}) {
  if (!(await requireManager())) return { error: "Manager only." };
  const orgId = await requireOrgId();
  const label = input.label.trim();
  if (!label) return { error: "Label is required." };

  const key = await uniqueKey(slugify(label), async (k) =>
    Boolean(
      await prisma.parameterDef.findUnique({ where: { orgId_key: { orgId, key: k } } })
    )
  );
  const max = await prisma.parameterDef.aggregate({
    where: { orgId },
    _max: { sortOrder: true },
  });
  const p = await prisma.parameterDef.create({
    data: {
      orgId,
      key,
      label,
      valueType: input.valueType as ValueType,
      unit: input.unit || null,
      options: input.options ?? [],
      appliesTo: input.appliesTo ?? ["*"],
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
  const orgId = await requireOrgId();
  await prisma.parameterDef.update({
    where: { orgId_key: { orgId, key } },
    data: {
      ...(data.label !== undefined ? { label: data.label } : {}),
      ...(data.valueType !== undefined
        ? { valueType: data.valueType as ValueType }
        : {}),
      ...(data.unit !== undefined ? { unit: data.unit || null } : {}),
      ...(data.options !== undefined ? { options: data.options } : {}),
      ...(data.appliesTo !== undefined ? { appliesTo: data.appliesTo } : {}),
    },
  });
  return { ok: true };
}

export async function deleteParameterDef(key: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  const orgId = await requireOrgId();
  await prisma.parameterDef.delete({ where: { orgId_key: { orgId, key } } });
  return { ok: true };
}

export async function deleteFeature(id: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.mapFeature.delete({ where: { id } });
  return { ok: true };
}

export async function updateMapConfig(
  mapId: string,
  data: {
    baseLayer?: string;
    gridOn?: boolean;
    centerLat?: number;
    centerLng?: number;
    zoom?: number;
  }
) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.courseMap.update({
    where: { id: mapId },
    data: {
      ...(data.baseLayer !== undefined
        ? { baseLayer: data.baseLayer as "satellite" | "street" | "topo" }
        : {}),
      ...(data.gridOn !== undefined ? { gridOn: data.gridOn } : {}),
      ...(data.centerLat !== undefined ? { centerLat: data.centerLat } : {}),
      ...(data.centerLng !== undefined ? { centerLng: data.centerLng } : {}),
      ...(data.zoom !== undefined ? { zoom: data.zoom } : {}),
    },
  });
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
