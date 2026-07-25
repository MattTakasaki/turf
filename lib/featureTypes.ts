// The modular taxonomy of everything that can be plotted on the course map.
// This is the seed source of truth; rows live in the FeatureType table so the
// set can be extended/edited later without a code change.

export type FeatureGeometry = "polygon" | "line" | "point";

export interface FeatureTypeDef {
  key: string;
  label: string;
  category: FeatureCategory;
  geometry: FeatureGeometry;
  color: string;
  icon?: string;
  sortOrder: number;
}

export const FEATURE_CATEGORIES = [
  "surface",
  "hazard",
  "terrain",
  "path",
  "boundary",
  "irrigation",
  "drainage",
  "infrastructure",
] as const;
export type FeatureCategory = (typeof FEATURE_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<FeatureCategory, string> = {
  surface: "Playing Surfaces",
  hazard: "Hazards",
  terrain: "Terrain & Vegetation",
  path: "Paths",
  boundary: "Boundaries",
  irrigation: "Irrigation",
  drainage: "Drainage",
  infrastructure: "Infrastructure",
};

let n = 0;
const t = (
  key: string,
  label: string,
  category: FeatureCategory,
  geometry: FeatureGeometry,
  color: string,
  icon?: string
): FeatureTypeDef => ({ key, label, category, geometry, color, icon, sortOrder: n++ });

export const FEATURE_TYPES: FeatureTypeDef[] = [
  // Playing surfaces
  t("green", "Green", "surface", "polygon", "#2f9e44", "🟢"),
  t("collar", "Collar / Apron", "surface", "polygon", "#40c057"),
  t("tee", "Tee", "surface", "polygon", "#69db7c"),
  t("fairway", "Fairway", "surface", "polygon", "#94d82d"),
  t("approach", "Approach", "surface", "polygon", "#a9e34b"),
  t("rough", "Rough", "surface", "polygon", "#66a80f"),
  t("thick_rough", "Thick Rough", "surface", "polygon", "#5c940d"),
  t("native", "Native / No-Mow", "surface", "polygon", "#b08968"),
  t("fescue", "Fescue", "surface", "polygon", "#c2a878"),
  t("nursery", "Nursery / Practice Green", "surface", "polygon", "#38d9a9"),
  t("driving_range", "Driving Range", "surface", "polygon", "#82c91e"),

  // Hazards
  t("bunker", "Bunker", "hazard", "polygon", "#ffe066", "🏖️"),
  t("water", "Water Hazard / Pond", "hazard", "polygon", "#4dabf7", "💧"),
  t("waste_area", "Waste Area", "hazard", "polygon", "#e8c39e"),

  // Terrain & vegetation
  t("forest", "Forest / Woods", "terrain", "polygon", "#2b8a3e", "🌲"),
  t("garden_bed", "Garden Bed", "terrain", "polygon", "#f783ac"),
  t("wetland", "Wetland", "terrain", "polygon", "#20c997"),

  // Paths
  t("cart_path", "Cart Path", "path", "line", "#ced4da"),
  t("walking_path", "Walking Path", "path", "line", "#dee2e6"),

  // Boundaries
  t("property_boundary", "Property Boundary", "boundary", "polygon", "#f03e3e"),
  t("hole_boundary", "Hole Boundary", "boundary", "polygon", "#fab005"),
  t("out_of_bounds", "Out of Bounds", "boundary", "line", "#adb5bd"),

  // Irrigation
  t("sprinkler_head", "Sprinkler Head", "irrigation", "point", "#228be6", "💦"),
  t("rotor", "Rotor", "irrigation", "point", "#1971c2"),
  t("quick_coupler", "Quick Coupler", "irrigation", "point", "#15aabf"),
  t("valve", "Isolation Valve", "irrigation", "point", "#0c8599"),
  t("spigot", "Water Spigot", "irrigation", "point", "#3bc9db", "🚰"),
  t("pump_station", "Pump Station", "irrigation", "point", "#1098ad"),

  // Drainage
  t("drain", "Drain / Catch Basin", "drainage", "point", "#7048e8", "🕳️"),
  t("drain_line", "Drainage Line", "drainage", "line", "#9775fa"),
  t("swale", "Swale", "drainage", "line", "#b197fc"),

  // Infrastructure
  t("pin", "Pin / Hole", "infrastructure", "point", "#fa5252", "⛳"),
  t("tee_marker", "Tee Marker", "infrastructure", "point", "#f76707"),
  t("yardage_marker", "Yardage Marker", "infrastructure", "point", "#f59f00"),
  t("bridge", "Bridge", "infrastructure", "point", "#a3856b"),
  t("building", "Building / Shelter", "infrastructure", "point", "#748ffc", "🏠"),
  t("water_fountain", "Water Fountain", "infrastructure", "point", "#22b8cf"),
];

export const FEATURE_TYPE_BY_KEY: Record<string, FeatureTypeDef> = Object.fromEntries(
  FEATURE_TYPES.map((f) => [f.key, f])
);

// Default layer grouping used when seeding a fresh map.
export const DEFAULT_LAYERS = [
  "Surfaces",
  "Hazards",
  "Terrain & Vegetation",
  "Paths & Boundaries",
  "Irrigation",
  "Drainage",
  "Infrastructure",
];

// Which layer a feature category belongs to by default.
export const CATEGORY_TO_LAYER: Record<FeatureCategory, string> = {
  surface: "Surfaces",
  hazard: "Hazards",
  terrain: "Terrain & Vegetation",
  path: "Paths & Boundaries",
  boundary: "Paths & Boundaries",
  irrigation: "Irrigation",
  drainage: "Drainage",
  infrastructure: "Infrastructure",
};
