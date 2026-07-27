import { PrismaClient } from "@prisma/client";
import { FEATURE_TYPES, DEFAULT_LAYERS } from "../lib/featureTypes";
import { DEFAULT_COURSE } from "../lib/course";

export interface SeedMapScope {
  orgId: string;
  courseId: string;
}

/**
 * Seeds the org's map vocabulary (feature types, parameter defs) and ensures
 * the course has a CourseMap with default layers, sections and holes.
 *
 * Idempotent: safe to re-run without wiping drawn features or user edits.
 * Feature types and parameter defs are org-scoped, the map is course-scoped.
 */
export async function seedMap(prisma: PrismaClient, scope: SeedMapScope) {
  const { orgId, courseId } = scope;

  for (const ft of FEATURE_TYPES) {
    await prisma.featureType.upsert({
      where: { orgId_key: { orgId, key: ft.key } },
      create: { ...ft, orgId, icon: ft.icon ?? null },
      update: {
        label: ft.label,
        category: ft.category,
        geometry: ft.geometry,
        color: ft.color,
        icon: ft.icon ?? null,
        sortOrder: ft.sortOrder,
      },
    });
  }

  // Prefer the course's own geo-reference; fall back to the packaged default.
  const course = await prisma.course.findUnique({ where: { id: courseId } });

  let map = await prisma.courseMap.findFirst({ where: { courseId } });
  if (!map) {
    map = await prisma.courseMap.create({
      data: {
        courseId,
        name: course?.name ?? DEFAULT_COURSE.name,
        centerLat: course?.latitude ?? DEFAULT_COURSE.centerLat,
        centerLng: course?.longitude ?? DEFAULT_COURSE.centerLng,
        zoom: DEFAULT_COURSE.zoom,
        minZoom: DEFAULT_COURSE.minZoom,
        maxZoom: DEFAULT_COURSE.maxZoom,
        baseLayer: DEFAULT_COURSE.baseLayer,
      },
    });
  }

  const existingLayers = await prisma.mapLayer.count({ where: { mapId: map.id } });
  if (existingLayers === 0) {
    for (let i = 0; i < DEFAULT_LAYERS.length; i++) {
      await prisma.mapLayer.create({
        data: { mapId: map.id, name: DEFAULT_LAYERS[i], sortOrder: i, visible: false },
      });
    }
  }

  // Default optional parameter/tag schema (editable in the UI).
  // options/appliesTo are JSONB now, so real arrays go straight in.
  const params = [
    {
      key: "grass_type",
      label: "Grass type",
      valueType: "select" as const,
      unit: null as string | null,
      options: [
        "Creeping bentgrass",
        "Poa annua (annual bluegrass)",
        "Bentgrass / Poa mix",
        "Kentucky bluegrass",
        "Perennial ryegrass",
        "Fine fescue",
        "Tall fescue",
      ],
      appliesTo: ["surface"],
      sortOrder: 0,
    },
    {
      key: "mowing_height",
      label: "Mowing height",
      valueType: "number" as const,
      unit: "mm",
      options: [] as string[],
      appliesTo: ["surface"],
      sortOrder: 1,
    },
    {
      key: "sprinkler_radius",
      label: "Sprinkler radius",
      valueType: "number" as const,
      unit: "m",
      options: [] as string[],
      appliesTo: ["irrigation"],
      sortOrder: 2,
    },
    {
      key: "notes",
      label: "Notes",
      valueType: "text" as const,
      unit: null,
      options: [] as string[],
      appliesTo: ["*"],
      sortOrder: 3,
    },
  ];
  for (const p of params) {
    await prisma.parameterDef.upsert({
      where: { orgId_key: { orgId, key: p.key } },
      create: { ...p, orgId, builtin: true },
      update: {}, // don't clobber user edits to builtins on reseed
    });
  }

  // Default course hierarchy. Three nines for a 27-hole club, otherwise a
  // single 18 (or whatever holeCount the course declares).
  const sectionCount = await prisma.courseSection.count({ where: { mapId: map.id } });
  if (sectionCount === 0) {
    const holeCount = course?.holeCount ?? 18;
    const nines =
      holeCount >= 27 ? ["South", "North", "West"] : holeCount > 9 ? ["Front", "Back"] : ["Main"];
    const per = Math.max(1, Math.round(holeCount / nines.length));
    for (let s = 0; s < nines.length; s++) {
      const section = await prisma.courseSection.create({
        data: { mapId: map.id, name: nines[s], sortOrder: s },
      });
      for (let h = 1; h <= per; h++) {
        await prisma.hole.create({
          data: {
            mapId: map.id,
            sectionId: section.id,
            number: h,
            label: `${nines[s]} ${h}`,
            sortOrder: s * per + h,
          },
        });
      }
    }
  }

  return map;
}
