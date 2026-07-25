"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "@geoman-io/leaflet-geoman-free";
import "@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css";
import {
  MapConfigDTO,
  MapLayerDTO,
  FeatureTypeDTO,
  MapFeatureDTO,
  OverlayDTO,
  SectionDTO,
  ParameterDefDTO,
} from "@/lib/mapTypes";
import { CATEGORY_LABELS, CATEGORY_TO_LAYER, FeatureCategory } from "@/lib/featureTypes";
import {
  createFeature,
  updateFeatureGeometry,
  updateFeature,
  deleteFeature,
  updateMapConfig,
  setLayerVisible,
  addOverlay,
  updateOverlay,
  deleteOverlay,
} from "@/app/actions/map";
import { FeatureForm, FeatureFormValues } from "./FeatureForm";
import { NewFeatureTypeForm } from "./NewFeatureTypeForm";
import { ParameterManager } from "./ParameterManager";

type Mode = "view" | "draw" | "edit" | "remove";

const BASE_LAYERS: Record<string, { label: string; make: () => L.TileLayer }> = {
  satellite: {
    label: "Satellite",
    make: () =>
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { maxNativeZoom: 19, maxZoom: 22, attribution: "Tiles © Esri" }
      ),
  },
  street: {
    label: "Street",
    make: () =>
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxNativeZoom: 19,
        maxZoom: 22,
        attribution: "© OpenStreetMap contributors",
      }),
  },
  topo: {
    label: "Topographic",
    make: () =>
      L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
        maxNativeZoom: 17,
        maxZoom: 22,
        attribution: "© OpenTopoMap (CC-BY-SA)",
      }),
  },
};

export default function MapWorkspace({
  map: mapCfg,
  featureTypes: initialTypes,
  layers: initialLayers,
  features: initialFeatures,
  overlays: initialOverlays,
  sections,
  paramDefs: initialParams,
}: {
  map: MapConfigDTO;
  featureTypes: FeatureTypeDTO[];
  layers: MapLayerDTO[];
  features: MapFeatureDTO[];
  overlays: OverlayDTO[];
  sections: SectionDTO[];
  paramDefs: ParameterDefDTO[];
}) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseRef = useRef<Record<string, L.TileLayer>>({});
  const groupsRef = useRef<Map<string, L.LayerGroup>>(new Map());
  const featureLayerRef = useRef<Map<string, L.Layer>>(new Map());
  const radiusCircleRef = useRef<Map<string, L.Circle>>(new Map());
  const overlayLayerRef = useRef<Map<string, L.ImageOverlay>>(new Map());
  const gridRef = useRef<L.LayerGroup | null>(null);
  const prevSelectedRef = useRef<string | null>(null);

  const [featureTypes, setFeatureTypes] = useState(initialTypes);
  const [paramDefs, setParamDefs] = useState(initialParams);
  const [features, setFeatures] = useState<MapFeatureDTO[]>(initialFeatures);
  const [layerVis, setLayerVis] = useState<Record<string, boolean>>(
    Object.fromEntries(initialLayers.map((l) => [l.id, l.visible]))
  );
  const [overlays, setOverlays] = useState<OverlayDTO[]>(initialOverlays);
  const [baseLayer, setBaseLayer] = useState(mapCfg.baseLayer);
  const [gridOn, setGridOn] = useState(mapCfg.gridOn);
  const [mode, setMode] = useState<Mode>("view");
  const [activeType, setActiveType] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingSelected, setEditingSelected] = useState(false);
  const [showNewType, setShowNewType] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [ready, setReady] = useState(false);
  const [pendingCreate, setPendingCreate] = useState<{ typeKey: string; geometry: any } | null>(
    null
  );

  const ftByKey: Record<string, FeatureTypeDTO> = Object.fromEntries(
    featureTypes.map((f) => [f.key, f])
  );
  const holeById = new Map(sections.flatMap((s) => s.holes.map((h) => [h.id, { ...h, sectionName: s.name }])));

  // refs mirroring state for Leaflet handlers
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const activeTypeRef = useRef(activeType);
  activeTypeRef.current = activeType;
  const featuresRef = useRef(features);
  featuresRef.current = features;

  const drawIcon = L.divIcon({
    className: "gwms-draw-pin",
    html: `<span style="display:block;width:14px;height:14px;border-radius:50%;background:#3ddc84;border:2px solid #04130b;box-shadow:0 0 0 2px #3ddc84"></span>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });

  function layerIdForCategory(cat: string): string | null {
    const name = CATEGORY_TO_LAYER[cat as FeatureCategory];
    return initialLayers.find((x) => x.name === name)?.id ?? null;
  }

  // Draw/refresh the coverage circle for a point feature that carries a
  // `sprinkler_radius` (metres). Drawn into the feature's group so it toggles
  // and deletes alongside the point.
  function syncRadiusCircle(f: MapFeatureDTO, group?: L.LayerGroup) {
    const map = mapRef.current;
    if (!map) return;
    let geom: any;
    try {
      geom = JSON.parse(f.geometry);
    } catch {
      return;
    }
    const props = safeParse(f.properties);
    const radius = Number(props.sprinkler_radius);
    const color = ftByKey[f.typeKey]?.color ?? "#3ddc84";
    let circle = radiusCircleRef.current.get(f.id);
    const applicable = geom.type === "Point" && radius > 0;
    if (applicable) {
      const [lng, lat] = geom.coordinates;
      if (!circle) {
        circle = L.circle([lat, lng], {
          radius,
          color,
          weight: 1,
          opacity: 0.6,
          fillColor: color,
          fillOpacity: 0.08,
          interactive: false,
          dashArray: "4 4",
        });
        radiusCircleRef.current.set(f.id, circle);
        const g = group ?? groupsRef.current.get(f.layerId ?? "__none");
        if (g) g.addLayer(circle);
        else circle.addTo(map);
      } else {
        circle.setLatLng([lat, lng]);
        circle.setRadius(radius);
      }
    } else if (circle) {
      for (const g of groupsRef.current.values()) g.removeLayer(circle);
      map.removeLayer(circle);
      radiusCircleRef.current.delete(f.id);
    }
  }

  function restyleFeature(id: string, hl: boolean) {
    const layer = featureLayerRef.current.get(id) as any;
    const f = featuresRef.current.find((x) => x.id === id);
    if (!layer || !f) return;
    const color = ftByKey[f.typeKey]?.color ?? "#3ddc84";
    let geom: any;
    try {
      geom = JSON.parse(f.geometry);
    } catch {
      return;
    }
    if (geom.type === "Point") {
      layer.setStyle?.({ radius: hl ? 9 : 6, weight: hl ? 3 : 1.5, color: hl ? "#ffffff" : "#04130b", fillColor: color });
    } else {
      layer.setStyle?.({ color: hl ? "#ffffff" : color, weight: hl ? 4 : geom.type === "LineString" ? 3 : 2, fillColor: color });
    }
  }

  function enableLayer(id: string) {
    const map = mapRef.current;
    setLayerVis((v) => ({ ...v, [id]: true }));
    const g = groupsRef.current.get(id);
    if (g && map) g.addTo(map);
    setLayerVisible(id, true);
  }

  function renderFeature(f: MapFeatureDTO) {
    const map = mapRef.current;
    if (!map) return;
    const ft = ftByKey[f.typeKey];
    const color = ft?.color ?? "#3ddc84";
    let geom: any;
    try {
      geom = JSON.parse(f.geometry);
    } catch {
      return;
    }

    // ensure the group first, so the radius circle sits beneath the marker
    const key = f.layerId ?? "__none";
    let g = groupsRef.current.get(key);
    if (!g) {
      g = L.layerGroup();
      groupsRef.current.set(key, g);
      if (f.layerId == null || layerVis[f.layerId]) g.addTo(map);
    }
    syncRadiusCircle(f, g);

    let layer: L.Layer;
    if (geom.type === "Point") {
      const [lng, lat] = geom.coordinates;
      layer = L.circleMarker([lat, lng], { radius: 6, color: "#04130b", weight: 1.5, fillColor: color, fillOpacity: 0.95 });
    } else if (geom.type === "LineString") {
      const latlngs = geom.coordinates.map(([lng, lat]: number[]) => [lat, lng]);
      layer = L.polyline(latlngs as any, { color, weight: 3 });
    } else {
      const latlngs = geom.coordinates.map((ring: number[][]) => ring.map(([lng, lat]) => [lat, lng]));
      layer = L.polygon(latlngs as any, { color, weight: 2, fillColor: color, fillOpacity: 0.35 });
    }
    (layer as any)._gid = f.id;
    layer.bindTooltip(f.name, { direction: "top", sticky: true });
    layer.on("click", () => {
      const m = modeRef.current;
      if (m === "view" || m === "edit") {
        setSelectedId(f.id);
        setEditingSelected(m === "edit");
      }
    });
    layer.on("pm:update", () => persistGeometry(f.id));
    layer.on("pm:dragend", () => persistGeometry(f.id));

    g.addLayer(layer);
    featureLayerRef.current.set(f.id, layer);
  }

  async function persistGeometry(id: string) {
    const layer = featureLayerRef.current.get(id) as any;
    if (!layer) return;
    const geom = layer.toGeoJSON().geometry;
    const s = JSON.stringify(geom);
    const circle = radiusCircleRef.current.get(id);
    if (circle && layer.getLatLng) circle.setLatLng(layer.getLatLng());
    setFeatures((fs) => fs.map((f) => (f.id === id ? { ...f, geometry: s } : f)));
    await updateFeatureGeometry(id, s);
  }

  // -- init map once --------------------------------------------------------
  useEffect(() => {
    if (!elRef.current || mapRef.current) return;
    const map = L.map(elRef.current, {
      center: [mapCfg.centerLat, mapCfg.centerLng],
      zoom: mapCfg.zoom,
      minZoom: mapCfg.minZoom,
      maxZoom: 22,
      preferCanvas: true,
    });
    mapRef.current = map;

    for (const key of Object.keys(BASE_LAYERS)) baseRef.current[key] = BASE_LAYERS[key].make();
    (baseRef.current[baseLayer] ?? baseRef.current.satellite).addTo(map);
    map.pm.setGlobalOptions({ snappable: true, snapDistance: 15 });

    for (const o of initialOverlays) {
      const ov = L.imageOverlay(o.url, [[o.southLat, o.westLng], [o.northLat, o.eastLng]], {
        opacity: o.opacity,
      });
      overlayLayerRef.current.set(o.id, ov);
      if (o.visible) ov.addTo(map);
    }

    // Draw complete → open the tagging modal (nothing is saved until Save).
    map.on("pm:create", (e: any) => {
      const geometry = e.layer.toGeoJSON().geometry;
      e.layer.remove();
      const typeKey = activeTypeRef.current;
      if (!typeKey) return;
      setPendingCreate({ typeKey, geometry });
    });

    map.on("pm:remove", async (e: any) => {
      const id = e.layer?._gid;
      if (!id) return;
      const circle = radiusCircleRef.current.get(id);
      if (circle) {
        for (const g of groupsRef.current.values()) g.removeLayer(circle);
        map.removeLayer(circle);
        radiusCircleRef.current.delete(id);
      }
      featureLayerRef.current.delete(id);
      setFeatures((fs) => fs.filter((f) => f.id !== id));
      await deleteFeature(id);
    });

    let t: any;
    map.on("moveend", () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const c = map.getCenter();
        updateMapConfig(mapCfg.id, { centerLat: c.lat, centerLng: c.lng, zoom: map.getZoom() });
        if (gridRef.current) drawGrid();
      }, 800);
    });

    for (const f of initialFeatures) renderFeature(f);
    setReady(true);
    // Correct the canvas size after layout settles (setTimeout fires reliably
    // even when the tab is backgrounded, unlike requestAnimationFrame).
    setTimeout(() => map.invalidateSize(), 120);

    return () => {
      map.remove();
      mapRef.current = null;
      // Reset every layer registry — otherwise a remount (React Strict Mode
      // double-invoke in dev, or a fast refresh) leaves stale groups tied to
      // the destroyed map, and features render into them instead of the live
      // map (the "toggle a layer to make them appear" glitch).
      groupsRef.current.clear();
      featureLayerRef.current.clear();
      radiusCircleRef.current.clear();
      overlayLayerRef.current.clear();
      baseRef.current = {};
      gridRef.current = null;
      prevSelectedRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // -- mode / active type / modal → geoman drawing --------------------------
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.pm.disableDraw();
    if (map.pm.globalEditModeEnabled()) map.pm.disableGlobalEditMode();
    if (map.pm.globalRemovalModeEnabled()) map.pm.disableGlobalRemovalMode();

    if (pendingCreate) return; // pause interactions while the modal is open

    if (mode === "draw" && activeType) {
      const ft = ftByKey[activeType];
      const shape = ft.geometry === "point" ? "Marker" : ft.geometry === "line" ? "Line" : "Polygon";
      map.pm.enableDraw(shape as any, {
        continueDrawing: true,
        markerStyle: { icon: drawIcon },
        templineStyle: { color: ft.color },
        hintlineStyle: { color: ft.color, dashArray: [5, 5] },
        pathOptions: { color: ft.color, fillColor: ft.color, fillOpacity: 0.3 },
      } as any);
    } else if (mode === "remove") {
      map.pm.enableGlobalRemovalMode();
    }
    // In edit mode we don't use global edit; clicking a feature selects it,
    // opens its tag menu, and enables reshaping on just that feature (below).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, activeType, pendingCreate, ready]);

  // -- selection: highlight + per-feature geometry editing in edit mode ------
  useEffect(() => {
    if (!ready) return;
    const prev = prevSelectedRef.current;
    if (prev && prev !== selectedId) restyleFeature(prev, false);
    featureLayerRef.current.forEach((l: any, id) => {
      const shouldEdit = mode === "edit" && id === selectedId;
      if (l.pm) {
        if (shouldEdit && !l.pm.enabled()) l.pm.enable({ allowSelfIntersection: false });
        else if (!shouldEdit && l.pm.enabled && l.pm.enabled()) l.pm.disable();
      }
    });
    if (selectedId) restyleFeature(selectedId, true);
    prevSelectedRef.current = selectedId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, mode, ready]);

  // -- base layer -----------------------------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const [k, l] of Object.entries(baseRef.current)) {
      if (k === baseLayer) l.addTo(map);
      else map.removeLayer(l);
    }
    updateMapConfig(mapCfg.id, { baseLayer });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseLayer, ready]);

  // -- grid -----------------------------------------------------------------
  function drawGrid() {
    const map = mapRef.current;
    if (!map) return;
    if (!gridRef.current) gridRef.current = L.layerGroup().addTo(map);
    const g = gridRef.current;
    g.clearLayers();
    const b = map.getBounds();
    const step = 0.0025;
    const style = { color: "#7fd8a8", weight: 1, opacity: 0.25, interactive: false };
    const lat0 = Math.floor(b.getSouth() / step) * step;
    for (let lat = lat0; lat <= b.getNorth(); lat += step)
      L.polyline([[lat, b.getWest()], [lat, b.getEast()]], style).addTo(g);
    const lng0 = Math.floor(b.getWest() / step) * step;
    for (let lng = lng0; lng <= b.getEast(); lng += step)
      L.polyline([[b.getSouth(), lng], [b.getNorth(), lng]], style).addTo(g);
  }
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (gridOn) drawGrid();
    else if (gridRef.current) {
      gridRef.current.remove();
      gridRef.current = null;
    }
    updateMapConfig(mapCfg.id, { gridOn });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridOn, ready]);

  // -- actions --------------------------------------------------------------
  function toggleLayer(id: string) {
    const map = mapRef.current;
    const next = !layerVis[id];
    setLayerVis((v) => ({ ...v, [id]: next }));
    const g = groupsRef.current.get(id);
    if (g && map) {
      if (next) g.addTo(map);
      else map.removeLayer(g);
    }
    setLayerVisible(id, next);
  }

  function selectAndFly(id: string) {
    setSelectedId(id);
    const map = mapRef.current;
    const layer = featureLayerRef.current.get(id) as any;
    if (!map || !layer) return;
    if (layer.getBounds) map.fitBounds(layer.getBounds(), { maxZoom: 19, padding: [40, 40] });
    else if (layer.getLatLng) map.setView(layer.getLatLng(), Math.max(map.getZoom(), 18));
  }

  async function removeFeature(id: string) {
    const map = mapRef.current;
    const layer = featureLayerRef.current.get(id);
    const circle = radiusCircleRef.current.get(id);
    if (map) {
      if (layer) {
        for (const g of groupsRef.current.values()) g.removeLayer(layer);
        map.removeLayer(layer);
      }
      if (circle) {
        for (const g of groupsRef.current.values()) g.removeLayer(circle);
        map.removeLayer(circle);
      }
    }
    featureLayerRef.current.delete(id);
    radiusCircleRef.current.delete(id);
    setFeatures((fs) => fs.filter((f) => f.id !== id));
    if (selectedId === id) setSelectedId(null);
    await deleteFeature(id);
  }

  async function saveNewFeature(vals: FeatureFormValues) {
    if (!pendingCreate) return;
    const { typeKey, geometry } = pendingCreate;
    const ft = ftByKey[typeKey];
    const layerId = layerIdForCategory(ft.category);
    const geomStr = JSON.stringify(geometry);
    const propsStr = JSON.stringify(vals.properties);
    const res = await createFeature({
      mapId: mapCfg.id,
      typeKey,
      name: vals.name,
      geometry: geomStr,
      layerId,
      holeId: vals.holeId,
      properties: propsStr,
    });
    if ("error" in res && res.error) {
      window.alert(res.error);
      return;
    }
    const nf: MapFeatureDTO = {
      id: (res as any).id,
      typeKey,
      name: vals.name,
      layerId,
      geometry: geomStr,
      properties: propsStr,
      holeId: vals.holeId,
    };
    setFeatures((fs) => [...fs, nf]);
    renderFeature(nf);
    // reveal the layer we drew into so the new feature shows immediately
    if (layerId && !layerVis[layerId]) enableLayer(layerId);
    setPendingCreate(null);
  }

  async function saveEditFeature(id: string, vals: FeatureFormValues) {
    const propsStr = JSON.stringify(vals.properties);
    setFeatures((fs) =>
      fs.map((f) => (f.id === id ? { ...f, name: vals.name, holeId: vals.holeId, properties: propsStr } : f))
    );
    const layer = featureLayerRef.current.get(id);
    const f = featuresRef.current.find((x) => x.id === id);
    if (layer && f)
      layer.bindTooltip(vals.name, {
        direction: "top",
        sticky: true,
      });
    // add/update/remove the sprinkler coverage circle if the radius changed
    if (f) syncRadiusCircle({ ...f, properties: propsStr });
    setEditingSelected(false);
    await updateFeature(id, { name: vals.name, holeId: vals.holeId, properties: propsStr });
  }

  async function onUpload(file: File) {
    const map = mapRef.current;
    if (!map) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch("/api/map/upload", { method: "POST", body: fd });
      const data = await r.json();
      if (!r.ok) return window.alert(data.error || "Upload failed.");
      const b = map.getBounds();
      const res = await addOverlay({
        mapId: mapCfg.id,
        name: file.name,
        url: data.url,
        southLat: b.getSouth(),
        westLng: b.getWest(),
        northLat: b.getNorth(),
        eastLng: b.getEast(),
      });
      if ("error" in res && res.error) return window.alert(res.error);
      const ov = L.imageOverlay(data.url, [[b.getSouth(), b.getWest()], [b.getNorth(), b.getEast()]], {
        opacity: 0.7,
      }).addTo(map);
      overlayLayerRef.current.set((res as any).id, ov);
      setOverlays((o) => [
        ...o,
        { id: (res as any).id, name: file.name, url: data.url, southLat: b.getSouth(), westLng: b.getWest(), northLat: b.getNorth(), eastLng: b.getEast(), opacity: 0.7, visible: true },
      ]);
    } finally {
      setUploading(false);
    }
  }
  function setOverlayOpacity(id: string, opacity: number) {
    overlayLayerRef.current.get(id)?.setOpacity(opacity);
    setOverlays((o) => o.map((x) => (x.id === id ? { ...x, opacity } : x)));
    updateOverlay(id, { opacity });
  }
  function toggleOverlay(id: string) {
    const map = mapRef.current!;
    const ov = overlayLayerRef.current.get(id);
    const cur = overlays.find((o) => o.id === id);
    if (!ov || !cur) return;
    const next = !cur.visible;
    if (next) ov.addTo(map);
    else map.removeLayer(ov);
    setOverlays((o) => o.map((x) => (x.id === id ? { ...x, visible: next } : x)));
    updateOverlay(id, { visible: next });
  }
  function repositionOverlay(id: string) {
    const map = mapRef.current!;
    const ov = overlayLayerRef.current.get(id);
    if (!ov) return;
    const b = map.getBounds();
    ov.setBounds(b);
    setOverlays((o) =>
      o.map((x) => (x.id === id ? { ...x, southLat: b.getSouth(), westLng: b.getWest(), northLat: b.getNorth(), eastLng: b.getEast() } : x))
    );
    updateOverlay(id, { southLat: b.getSouth(), westLng: b.getWest(), northLat: b.getNorth(), eastLng: b.getEast() });
  }
  function removeOverlay(id: string) {
    const map = mapRef.current!;
    const ov = overlayLayerRef.current.get(id);
    if (ov) map.removeLayer(ov);
    overlayLayerRef.current.delete(id);
    setOverlays((o) => o.filter((x) => x.id !== id));
    deleteOverlay(id);
  }

  const selected = features.find((f) => f.id === selectedId) ?? null;
  const selectedType = selected ? ftByKey[selected.typeKey] : null;
  const selectedProps: Record<string, unknown> = selected ? safeParse(selected.properties) : {};

  const typesByCat: Record<string, FeatureTypeDTO[]> = {};
  for (const ft of featureTypes) (typesByCat[ft.category] ??= []).push(ft);
  const featuresByLayer: Record<string, MapFeatureDTO[]> = {};
  for (const f of features) (featuresByLayer[f.layerId ?? "__none"] ??= []).push(f);

  return (
    <div className="relative flex min-h-0 flex-1 gap-3">
      {/* Sidebar */}
      <div className="w-80 shrink-0 space-y-4 overflow-y-auto overflow-x-hidden pr-1">
        <div className="card p-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-faint">Base map</div>
          <div className="grid grid-cols-3 gap-1">
            {Object.entries(BASE_LAYERS).map(([k, v]) => (
              <button
                key={k}
                onClick={() => setBaseLayer(k)}
                className={`rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                  baseLayer === k ? "bg-accent text-accent-contrast" : "bg-panel text-muted hover:bg-panel2"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <label className="mt-2 flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={gridOn} onChange={() => setGridOn((v) => !v)} /> Show grid
          </label>
        </div>

        <div className="card p-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-faint">Tools</div>
          <div className="grid grid-cols-3 gap-1">
            {(["view", "edit", "remove"] as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  if (m !== "draw") setActiveType(null);
                }}
                className={`rounded-lg px-2 py-1.5 text-xs font-medium capitalize transition-colors ${
                  mode === m ? "bg-accent text-accent-contrast" : "bg-panel text-muted hover:bg-panel2"
                }`}
              >
                {m === "view" ? "Select" : m}
              </button>
            ))}
          </div>
          {mode === "edit" && <p className="mt-2 text-xs text-faint">Drag vertices/points to reshape (auto-saves), and edit the parameter menu below.</p>}
          {mode === "remove" && <p className="mt-2 text-xs text-danger">Click a feature on the map to delete it.</p>}
        </div>

        {/* Parameter menu editor (change #4) */}
        {mode === "edit" && <ParameterManager paramDefs={paramDefs} setParamDefs={setParamDefs} />}

        {/* Draw palette (change #2: add types) */}
        <div className="card p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wide text-faint">Plot a feature</div>
            {mode === "draw" && (
              <button onClick={() => { setMode("view"); setActiveType(null); }} className="text-xs text-accent">stop</button>
            )}
          </div>
          <div className="space-y-2">
            {Object.keys(CATEGORY_LABELS).map((cat) =>
              typesByCat[cat] ? (
                <div key={cat}>
                  <div className="mb-1 text-[0.7rem] font-semibold uppercase tracking-wide text-faint">
                    {CATEGORY_LABELS[cat as FeatureCategory]}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {typesByCat[cat].map((ft) => (
                      <button
                        key={ft.key}
                        onClick={() => { setMode("draw"); setActiveType(ft.key); }}
                        className={`badge transition-colors ${activeType === ft.key ? "ring-2" : "hover:brightness-110"}`}
                        style={{ backgroundColor: `${ft.color}22`, color: ft.color, boxShadow: `inset 0 0 0 1px ${ft.color}66` }}
                        title={ft.geometry}
                      >
                        {ft.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null
            )}
          </div>
          <div className="mt-3">
            {showNewType ? (
              <NewFeatureTypeForm
                onCreated={(ft) => {
                  setFeatureTypes((t) => [...t, ft]);
                  setShowNewType(false);
                  setMode("draw");
                  setActiveType(ft.key);
                }}
                onCancel={() => setShowNewType(false)}
              />
            ) : (
              <button onClick={() => setShowNewType(true)} className="text-xs text-accent">
                + New feature type
              </button>
            )}
          </div>
          {mode === "draw" && activeType && (
            <p className="mt-2 text-xs text-accent">
              Drawing {ftByKey[activeType].label} ({ftByKey[activeType].geometry}). Click the map to place; keep placing to add more.
            </p>
          )}
        </div>

        <div className="card p-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-faint">Layers</div>
          <div className="space-y-1">
            {initialLayers.map((l) => (
              <label key={l.id} className="flex items-center justify-between gap-2 text-sm text-ink">
                <span className="flex items-center gap-2">
                  <input type="checkbox" checked={layerVis[l.id] ?? true} onChange={() => toggleLayer(l.id)} />
                  {l.name}
                </span>
                <span className="text-xs text-faint">{(featuresByLayer[l.id]?.length ?? 0) || ""}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="card p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wide text-faint">Image overlays</div>
            <label className="cursor-pointer text-xs text-accent">
              {uploading ? "Uploading…" : "+ Upload"}
              <input type="file" accept="image/*" className="hidden" disabled={uploading}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) onUpload(f); e.currentTarget.value = ""; }} />
            </label>
          </div>
          {overlays.length === 0 ? (
            <p className="text-xs text-faint">Upload a satellite/topographic scan; it drops onto the current view. Use “Fit to view” to reposition.</p>
          ) : (
            <div className="space-y-3">
              {overlays.map((o) => (
                <div key={o.id} className="rounded-lg bg-panel p-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-ink" title={o.name}>{o.name}</span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => toggleOverlay(o.id)} className="text-xs text-muted hover:text-ink">{o.visible ? "Hide" : "Show"}</button>
                      <button onClick={() => removeOverlay(o.id)} className="text-xs text-faint hover:text-danger">×</button>
                    </div>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} defaultValue={o.opacity}
                    onChange={(e) => setOverlayOpacity(o.id, Number(e.target.value))} className="mt-2 w-full" />
                  <button onClick={() => repositionOverlay(o.id)} className="mt-1 text-xs text-accent">Fit to current view</button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Selected feature */}
        {selected && selectedType && (
          <div className="card p-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wide text-faint">Selected feature</div>
              <button onClick={() => { setSelectedId(null); setEditingSelected(false); }} className="text-xs text-faint hover:text-ink">×</button>
            </div>
            {editingSelected ? (
              <FeatureForm
                key={selected.id}
                typeLabel={selectedType.label}
                category={selectedType.category}
                sections={sections}
                paramDefs={paramDefs}
                initial={{ name: selected.name, holeId: selected.holeId, properties: selectedProps }}
                submitLabel="Save"
                onSubmit={(v) => saveEditFeature(selected.id, v)}
                onCancel={() => setEditingSelected(false)}
                onAddParam={(p) => setParamDefs((d) => [...d, p])}
              />
            ) : (
              <>
                <div className="text-sm font-medium text-ink">{selected.name}</div>
                <div className="mt-0.5 text-xs text-muted">{selectedType.label}</div>
                {selected.holeId && holeById.get(selected.holeId) && (
                  <div className="mt-1 text-xs text-muted">
                    📍 {holeById.get(selected.holeId)!.sectionName} · {holeById.get(selected.holeId)!.label}
                  </div>
                )}
                {Object.keys(selectedProps).length > 0 && (
                  <div className="mt-2 space-y-0.5">
                    {Object.entries(selectedProps).map(([k, v]) => (
                      <div key={k} className="flex justify-between text-xs">
                        <span className="text-faint">{paramDefs.find((p) => p.key === k)?.label ?? k}</span>
                        <span className="text-muted">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button onClick={() => setEditingSelected(true)} className="btn-secondary text-xs">Edit tags</button>
                  <button onClick={() => selectAndFly(selected.id)} className="btn-ghost text-xs">Zoom to</button>
                  <button onClick={() => removeFeature(selected.id)} className="btn-danger text-xs">Delete</button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Map */}
      <div className="relative min-w-0 flex-1 overflow-hidden rounded-xl border border-line">
        <div ref={elRef} className="h-full w-full" />
        <div className="pointer-events-none absolute bottom-2 left-2 z-[1000] rounded-lg bg-app/80 px-2 py-1 text-xs text-muted backdrop-blur">
          {features.length} features · {mapCfg.name}
        </div>
      </div>

      {/* Create modal (change #1 + #3): nothing is saved unless you press Save */}
      {pendingCreate && ftByKey[pendingCreate.typeKey] && (
        <div className="absolute inset-0 z-[2000] flex items-center justify-center bg-app/70 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-sm p-4">
            <div className="mb-3">
              <h3 className="text-base font-semibold text-ink">
                New {ftByKey[pendingCreate.typeKey].label}
              </h3>
            </div>
            <FeatureForm
              typeLabel={ftByKey[pendingCreate.typeKey].label}
              category={ftByKey[pendingCreate.typeKey].category}
              sections={sections}
              paramDefs={paramDefs}
              initial={{
                name: `${ftByKey[pendingCreate.typeKey].label} ${
                  features.filter((f) => f.typeKey === pendingCreate.typeKey).length + 1
                }`,
                holeId: null,
                properties: {},
              }}
              submitLabel="Create"
              onSubmit={saveNewFeature}
              onCancel={() => setPendingCreate(null)}
              onAddParam={(p) => setParamDefs((d) => [...d, p])}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function safeParse(s: string): Record<string, unknown> {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}
