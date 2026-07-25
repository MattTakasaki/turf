// Serializable shapes passed from the map page (server) to the client editor.

export interface MapConfigDTO {
  id: string;
  name: string;
  centerLat: number;
  centerLng: number;
  zoom: number;
  minZoom: number;
  maxZoom: number;
  baseLayer: string;
  gridOn: boolean;
}

export interface MapLayerDTO {
  id: string;
  name: string;
  visible: boolean;
  sortOrder: number;
}

export interface FeatureTypeDTO {
  key: string;
  label: string;
  category: string;
  geometry: string; // polygon | line | point
  color: string;
  icon: string | null;
}

export interface MapFeatureDTO {
  id: string;
  typeKey: string;
  name: string;
  layerId: string | null;
  geometry: string; // GeoJSON geometry JSON string
  properties: string;
  holeId: string | null;
}

export interface HoleDTO {
  id: string;
  number: number;
  label: string;
  sectionId: string | null;
}

export interface SectionDTO {
  id: string;
  name: string;
  holes: HoleDTO[];
}

export interface ParameterDefDTO {
  key: string;
  label: string;
  valueType: string; // text | number | select | boolean
  unit: string | null;
  options: string[];
  appliesTo: string[]; // categories or ["*"]
  builtin: boolean;
}

export interface OverlayDTO {
  id: string;
  name: string;
  url: string;
  southLat: number;
  westLng: number;
  northLat: number;
  eastLng: number;
  opacity: number;
  visible: boolean;
}
