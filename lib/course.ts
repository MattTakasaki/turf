// Default course geo-reference. Modular: editable per-map in the DB.
export const DEFAULT_COURSE = {
  name: "Ottawa Hunt and Golf Club",
  // 1 Hunt Club Road, Ottawa, ON — approx clubhouse/property center.
  centerLat: 45.3405,
  centerLng: -75.6847,
  zoom: 16,
  minZoom: 13,
  maxZoom: 20,
  baseLayer: "satellite" as const,
  grassType: "Creeping bentgrass (greens/tees/fairways)",
};
