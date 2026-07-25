import { PrismaClient } from "@prisma/client";
import { FEATURE_TYPES, DEFAULT_LAYERS } from "../lib/featureTypes";
import { DEFAULT_COURSE } from "../lib/course";

// Idempotent: seeds the feature-type taxonomy and ensures one CourseMap exists
// with its default layers. Safe to run repeatedly without wiping drawn features.
export async function seedMap(prisma: PrismaClient) {
  for (const ft of FEATURE_TYPES) {
    await prisma.featureType.upsert({
      where: { key: ft.key },
      create: ft,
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

  let map = await prisma.courseMap.findFirst();
  if (!map) {
    map = await prisma.courseMap.create({
      data: {
        name: DEFAULT_COURSE.name,
        centerLat: DEFAULT_COURSE.centerLat,
        centerLng: DEFAULT_COURSE.centerLng,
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
  const params = [
    {
      key: "grass_type",
      label: "Grass type",
      valueType: "select",
      unit: null as string | null,
      options: JSON.stringify([
        "Creeping bentgrass",
        "Poa annua (annual bluegrass)",
        "Bentgrass / Poa mix",
        "Kentucky bluegrass",
        "Perennial ryegrass",
        "Fine fescue",
        "Tall fescue",
      ]),
      appliesTo: JSON.stringify(["surface"]),
      sortOrder: 0,
    },
    {
      key: "mowing_height",
      label: "Mowing height",
      valueType: "number",
      unit: "mm",
      options: "[]",
      appliesTo: JSON.stringify(["surface"]),
      sortOrder: 1,
    },
    {
      key: "sprinkler_radius",
      label: "Sprinkler radius",
      valueType: "number",
      unit: "m",
      options: "[]",
      appliesTo: JSON.stringify(["irrigation"]),
      sortOrder: 2,
    },
    {
      key: "notes",
      label: "Notes",
      valueType: "text",
      unit: null,
      options: "[]",
      appliesTo: JSON.stringify(["*"]),
      sortOrder: 3,
    },
  ];
  for (const p of params) {
    await prisma.parameterDef.upsert({
      where: { key: p.key },
      create: { ...p, builtin: true },
      update: {}, // don't clobber user edits to builtins on reseed
    });
  }

  // Default course hierarchy (a 27-hole club: three nines). Editable later.
  const sectionCount = await prisma.courseSection.count({ where: { mapId: map.id } });
  if (sectionCount === 0) {
    const nines = ["South", "North", "West"];
    for (let s = 0; s < nines.length; s++) {
      const section = await prisma.courseSection.create({
        data: { mapId: map.id, name: nines[s], sortOrder: s },
      });
      for (let h = 1; h <= 9; h++) {
        await prisma.hole.create({
          data: {
            mapId: map.id,
            sectionId: section.id,
            number: h,
            label: `${nines[s]} ${h}`,
            sortOrder: s * 9 + h,
          },
        });
      }
    }
  }

  return map;
}

// Allow running standalone: `npx tsx prisma/seedMap.ts`
if (process.argv[1] && process.argv[1].endsWith("seedMap.ts")) {
  const prisma = new PrismaClient();
  seedMap(prisma)
    .then(async (m) => {
      console.log(`Map seeded: ${m.name} (${m.id}); ${FEATURE_TYPES.length} feature types.`);
      await prisma.$disconnect();
    })
    .catch(async (e) => {
      console.error(e);
      await prisma.$disconnect();
      process.exit(1);
    });
}
