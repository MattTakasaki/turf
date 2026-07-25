import { METRIC_CATEGORY_BY_KEY } from "./metrics";
import { ChartConfig, ChartType, Aggregate } from "./chartData";

function fk(catKey: string, label: string): string | null {
  return METRIC_CATEGORY_BY_KEY[catKey]?.fields.find((f) => f.label === label)?.key ?? null;
}

export interface ChartPreset {
  key: string;
  name: string;
  config: ChartConfig;
}

function preset(
  key: string,
  name: string,
  categoryKey: string,
  labels: string[],
  chartType: ChartType = "line",
  aggregate: Aggregate = "avg",
  days: number | null = 90
): ChartPreset {
  const fieldKeys = labels
    .map((l) => fk(categoryKey, l))
    .filter((k): k is string => Boolean(k));
  return { key, name, config: { categoryKey, fieldKeys, chartType, days, aggregate } };
}

// Curated, superintendent-relevant preset charts.
export const CHART_PRESETS: ChartPreset[] = [
  preset("temp_humidity", "Temperature & Humidity", "environment", ["Air temperature", "Relative humidity"]),
  preset("rain_et", "Rainfall vs ET", "environment", ["Rainfall", "Evapotranspiration (ET)"], "bar", "sum"),
  preset("soil_moisture", "Soil Moisture vs Target", "moisture", ["Soil moisture %", "Target moisture %"]),
  preset("green_speed", "Green Speed Trend", "playing_conditions", ["Green speed"], "area"),
  preset("npk", "Nutrient Levels (N-P-K)", "nutrients", ["Nitrogen (N)", "Phosphorus (P)", "Potassium (K)"], "bar"),
  preset("turf_health", "Turf Health & Color", "turf", ["Health rating", "Color rating"]),
  preset("costs", "Cost Breakdown", "financial", ["Fertilizer cost", "Chemical cost", "Labor cost", "Water cost", "Fuel cost", "Sand cost", "Equipment repair cost"], "bar", "sum"),
];
