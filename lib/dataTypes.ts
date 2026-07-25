export interface MetricFieldDTO {
  key: string;
  label: string;
  unit: string | null;
  valueType: string; // number | text | longtext | select | rating | boolean | date
  options: string[];
  ratingMax: number | null;
}

export interface CategoryDTO {
  key: string;
  label: string;
}

export interface DataRecordDTO {
  id: string;
  recordedAt: string; // YYYY-MM-DD
  scope: string; // COURSE | HOLE | AREA
  holeId: string | null;
  courseAreaId: string | null;
  locationLabel: string;
  source: string; // MANUAL | CSV | API
  values: Record<string, unknown>;
  notes: string | null;
}

export interface LocationHoleDTO {
  id: string;
  label: string;
  sectionName: string;
}
export interface LocationAreaDTO {
  id: string;
  name: string;
}
