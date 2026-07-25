// Single source of truth for the "enum" string values stored in SQLite.
// Use these unions and label maps everywhere instead of raw strings.

export const DEPARTMENTS = ["TURF", "PROSHOP", "GOLF_OPS"] as const;
export type Department = (typeof DEPARTMENTS)[number];
export const DEPARTMENT_LABELS: Record<Department, string> = {
  TURF: "Turf / Grounds",
  PROSHOP: "Pro Shop",
  GOLF_OPS: "Golf Operations",
};

export const SKILL_STATUSES = ["APPROVED", "PENDING"] as const;
export type SkillStatus = (typeof SKILL_STATUSES)[number];

export const SCHEDULE_TYPES = ["STANDARD_DAILY", "ADDITIONAL"] as const;
export type ScheduleType = (typeof SCHEDULE_TYPES)[number];

export const COURSE_AREA_KINDS = [
  "GREEN",
  "TEE",
  "FAIRWAY",
  "ROUGH",
  "BUNKER",
  "APPROACH",
  "PRACTICE",
  "CLUBHOUSE",
  "OTHER",
] as const;
export type CourseAreaKind = (typeof COURSE_AREA_KINDS)[number];

export const SHIFT_STATUSES = ["SCHEDULED", "COMPLETED", "ABSENT"] as const;
export type ShiftStatus = (typeof SHIFT_STATUSES)[number];

export const ASSIGNMENT_STATUSES = ["ASSIGNED", "IN_PROGRESS", "DONE"] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

export const TRADE_TYPES = ["GIVEAWAY", "SWAP"] as const;
export type TradeType = (typeof TRADE_TYPES)[number];

export const TRADE_STATUSES = [
  "OPEN",
  "CLAIMED",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;
export type TradeStatus = (typeof TRADE_STATUSES)[number];

export const TRADE_STATUS_LABELS: Record<TradeStatus, string> = {
  OPEN: "Open",
  CLAIMED: "Awaiting manager",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

// Task categories used as the "kind of groundskeeping" tag.
export const TASK_CATEGORIES = [
  "Mowing",
  "Spraying",
  "Irrigation",
  "Bunkers",
  "Course Setup",
  "Detail / Hand Work",
  "Equipment",
  "General Labor",
] as const;
