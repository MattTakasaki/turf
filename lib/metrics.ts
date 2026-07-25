// The modular Field Data taxonomy: 16 categories, ~130 fields. This is the seed
// source of truth; rows live in MetricCategory/MetricField so the set stays
// editable/extendable and every field is referenced by a stable generated key.

export type MetricValueType =
  | "number"
  | "text"
  | "longtext"
  | "select"
  | "rating"
  | "boolean"
  | "date";

export interface MetricFieldDef {
  key: string;
  label: string;
  valueType: MetricValueType;
  unit?: string;
  options?: string[];
  ratingMax?: number;
}

export interface MetricCategoryDef {
  key: string;
  label: string;
  fields: MetricFieldDef[];
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

// field-def builders (key is filled in per-category below)
type Raw = Omit<MetricFieldDef, "key">;
const num = (label: string, unit?: string): Raw => ({ label, valueType: "number", unit });
const txt = (label: string): Raw => ({ label, valueType: "text" });
const long = (label: string): Raw => ({ label, valueType: "longtext" });
const sel = (label: string, options: string[]): Raw => ({ label, valueType: "select", options });
const rate = (label: string, ratingMax = 10): Raw => ({ label, valueType: "rating", ratingMax });
const bool = (label: string): Raw => ({ label, valueType: "boolean" });
const dt = (label: string): Raw => ({ label, valueType: "date" });

const WIND_DIRS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
const SEVERITY = ["None", "Trace", "Light", "Moderate", "Severe"];

const RAW: { key: string; label: string; fields: Raw[] }[] = [
  {
    key: "environment",
    label: "Environment",
    fields: [
      num("Air temperature", "°C"),
      num("Soil temperature", "°C"),
      num("Relative humidity", "%"),
      num("Rainfall", "mm"),
      num("Rain forecast", "mm"),
      num("Wind speed", "km/h"),
      sel("Wind direction", WIND_DIRS),
      num("Solar radiation", "W/m²"),
      num("Dew point", "°C"),
      num("Leaf wetness", "hrs"),
      sel("Frost risk", ["None", "Low", "Moderate", "High", "Severe"]),
      num("UV index"),
      num("Evapotranspiration (ET)", "mm"),
    ],
  },
  {
    key: "soil",
    label: "Soil",
    fields: [
      sel("Soil type", ["Sand", "Sandy loam", "Loam", "Silt loam", "Silt", "Clay loam", "Clay"]),
      num("pH"),
      num("Organic matter", "%"),
      num("Cation Exchange Capacity (CEC)", "cmol/kg"),
      num("Electrical Conductivity (EC)", "dS/m"),
      num("Bulk density", "g/cm³"),
      num("Compaction", "psi"),
      sel("Drainage", ["Poor", "Fair", "Good", "Excellent"]),
      num("Root depth", "cm"),
      num("Infiltration rate", "mm/hr"),
    ],
  },
  {
    key: "nutrients",
    label: "Nutrients",
    fields: [
      num("Nitrogen (N)", "ppm"),
      num("Phosphorus (P)", "ppm"),
      num("Potassium (K)", "ppm"),
      num("Calcium", "ppm"),
      num("Magnesium", "ppm"),
      num("Sulfur", "ppm"),
      num("Iron", "ppm"),
      num("Zinc", "ppm"),
      num("Manganese", "ppm"),
      num("Boron", "ppm"),
      num("Copper", "ppm"),
      long("Previous fertilizer applications"),
    ],
  },
  {
    key: "turf",
    label: "Turf",
    fields: [
      txt("Grass species"),
      num("Turf age", "yrs"),
      num("Turf density", "%"),
      rate("Color rating", 9),
      rate("Health rating", 10),
      sel("Stress level", ["None", "Low", "Moderate", "High", "Severe"]),
      num("Root depth", "cm"),
      num("Clipping yield", "g/m²"),
      num("Growth rate", "mm/day"),
      rate("Wear level", 10),
      rate("Recovery rate", 10),
    ],
  },
  {
    key: "moisture",
    label: "Moisture",
    fields: [
      num("Soil moisture %", "%"),
      num("Target moisture %", "%"),
      num("Dry spots", "count"),
      num("Saturation", "%"),
      num("Moisture uniformity", "%"),
    ],
  },
  {
    key: "playing_conditions",
    label: "Playing Conditions",
    fields: [
      num("Green speed", "ft"),
      num("Firmness", "gravities"),
      rate("Smoothness", 10),
      rate("Ball roll quality", 10),
      rate("Surface quality", 10),
      rate("Visual quality", 10),
    ],
  },
  {
    key: "irrigation",
    label: "Irrigation",
    fields: [
      txt("Irrigation zone"),
      num("Runtime", "min"),
      num("Flow rate", "gpm"),
      num("Water pressure", "psi"),
      sel("Sprinkler status", ["Operational", "Blocked", "Broken", "Off", "Needs adjustment"]),
      dt("Last irrigation"),
      txt("Water restrictions"),
    ],
  },
  {
    key: "maintenance",
    label: "Maintenance",
    fields: [
      num("Mowing height", "mm"),
      dt("Last mowing date"),
      txt("Mowing frequency"),
      bool("Rolling"),
      bool("Aeration"),
      bool("Topdressing"),
      bool("Verticutting"),
      bool("Overseeding"),
      bool("Brushing"),
      bool("Sanding"),
    ],
  },
  {
    key: "chemical_applications",
    label: "Chemical Applications",
    fields: [
      txt("Product"),
      txt("Application rate"),
      dt("Application date"),
      txt("Area treated"),
      txt("Target pest/disease"),
      txt("Weather during application"),
      num("Re-entry interval", "hrs"),
    ],
  },
  {
    key: "disease",
    label: "Disease",
    fields: [
      txt("Disease type"),
      sel("Severity", SEVERITY),
      txt("Area affected"),
      txt("Photos"),
      txt("GPS/location"),
      long("Notes"),
    ],
  },
  {
    key: "pests",
    label: "Pests",
    fields: [
      txt("Pest species"),
      num("Population count"),
      num("Trap counts"),
      sel("Damage level", SEVERITY),
      txt("Location"),
    ],
  },
  {
    key: "weeds",
    label: "Weeds",
    fields: [
      txt("Weed species"),
      num("Coverage %", "%"),
      sel("Severity", SEVERITY),
      txt("Location"),
    ],
  },
  {
    key: "equipment",
    label: "Equipment",
    fields: [
      txt("Equipment type"),
      num("Engine hours", "hrs"),
      num("Fuel level", "%"),
      sel("Blade/reel sharpness", ["Sharp", "Adequate", "Dull", "Needs grinding"]),
      long("Maintenance history"),
      long("Breakdowns"),
    ],
  },
  {
    key: "staff",
    label: "Staff",
    fields: [
      txt("Staff availability"),
      num("Hours worked", "hrs"),
      num("Assigned tasks"),
      num("Completed tasks"),
      txt("Delays"),
      long("Notes"),
    ],
  },
  {
    key: "financial",
    label: "Financial",
    fields: [
      num("Fertilizer cost", "$"),
      num("Chemical cost", "$"),
      num("Labor cost", "$"),
      num("Water cost", "$"),
      num("Fuel cost", "$"),
      num("Sand cost", "$"),
      num("Equipment repair cost", "$"),
      num("Budget remaining", "$"),
    ],
  },
  {
    key: "course_data",
    label: "Course Data",
    fields: [
      num("Hole number"),
      txt("Green"),
      txt("Tee"),
      txt("Fairway"),
      txt("Rough"),
      txt("Bunker"),
      txt("GPS/location"),
      num("Acreage", "ac"),
      txt("Irrigation zone"),
      txt("Grass species by area"),
    ],
  },
  {
    key: "observations",
    label: "Observations",
    fields: [
      long("Superintendent notes"),
      txt("Photos"),
      txt("Custom ratings"),
      long("Flags/issues"),
      long("Historical logs"),
    ],
  },
];

export const METRIC_CATEGORIES: MetricCategoryDef[] = RAW.map((cat) => ({
  key: cat.key,
  label: cat.label,
  fields: cat.fields.map((f) => ({ ...f, key: `${cat.key}_${slug(f.label)}` })),
}));

export const METRIC_CATEGORY_BY_KEY: Record<string, MetricCategoryDef> = Object.fromEntries(
  METRIC_CATEGORIES.map((c) => [c.key, c])
);
