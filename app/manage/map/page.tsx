import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { seedMap } from "@/prisma/seedMap";
import { EmptyState } from "@/components/ui";
import MapClient from "@/components/map/MapClient";

export const dynamic = "force-dynamic";

export default async function CourseMapPage() {
  const user = await getCurrentUser();
  if (!user?.isManager) {
    return <EmptyState>Manager view. Switch to a manager to see this.</EmptyState>;
  }

  let map = await prisma.courseMap.findFirst();
  if (!map) map = await seedMap(prisma);

  const [featureTypes, layers, features, overlays, sections, paramDefs] = await Promise.all([
    prisma.featureType.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.mapLayer.findMany({ where: { mapId: map.id }, orderBy: { sortOrder: "asc" } }),
    prisma.mapFeature.findMany({ where: { mapId: map.id } }),
    prisma.mapImageOverlay.findMany({ where: { mapId: map.id }, orderBy: { sortOrder: "asc" } }),
    prisma.courseSection.findMany({
      where: { mapId: map.id },
      orderBy: { sortOrder: "asc" },
      include: { holes: { orderBy: { sortOrder: "asc" } } },
    }),
    prisma.parameterDef.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-4 shrink-0">
        <h1 className="text-2xl font-bold text-ink">Course Map</h1>
        <p className="mt-1 text-sm text-muted">
          {map.name} · draw areas and plot points to configure the course. Everything saves automatically.
        </p>
      </div>

      <MapClient
        map={{
          id: map.id,
          name: map.name,
          centerLat: map.centerLat,
          centerLng: map.centerLng,
          zoom: map.zoom,
          minZoom: map.minZoom,
          maxZoom: map.maxZoom,
          baseLayer: map.baseLayer,
          gridOn: map.gridOn,
        }}
        featureTypes={featureTypes.map((f) => ({
          key: f.key,
          label: f.label,
          category: f.category,
          geometry: f.geometry,
          color: f.color,
          icon: f.icon,
        }))}
        layers={layers.map((l) => ({ id: l.id, name: l.name, visible: l.visible, sortOrder: l.sortOrder }))}
        features={features.map((f) => ({
          id: f.id,
          typeKey: f.typeKey,
          name: f.name,
          layerId: f.layerId,
          geometry: f.geometry,
          properties: f.properties,
          holeId: f.holeId,
        }))}
        sections={sections.map((s) => ({
          id: s.id,
          name: s.name,
          holes: s.holes.map((h) => ({
            id: h.id,
            number: h.number,
            label: h.label,
            sectionId: h.sectionId,
          })),
        }))}
        paramDefs={paramDefs.map((p) => ({
          key: p.key,
          label: p.label,
          valueType: p.valueType,
          unit: p.unit,
          options: JSON.parse(p.options) as string[],
          appliesTo: JSON.parse(p.appliesTo) as string[],
          builtin: p.builtin,
        }))}
        overlays={overlays.map((o) => ({
          id: o.id,
          name: o.name,
          url: o.url,
          southLat: o.southLat,
          westLng: o.westLng,
          northLat: o.northLat,
          eastLng: o.eastLng,
          opacity: o.opacity,
          visible: o.visible,
        }))}
      />
    </div>
  );
}
