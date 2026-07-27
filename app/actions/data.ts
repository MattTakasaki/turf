"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import type { Prisma, RecordScope } from "@prisma/client";
import { parseDayKey } from "@/lib/dates";
import { requireCourseId } from "@/lib/tenant";

async function requireManager() {
  const user = await getCurrentUser();
  return user?.isManager ? user : null;
}

export interface RecordInput {
  categoryKey: string;
  recordedAt: string; // YYYY-MM-DD
  scope?: string; // COURSE | HOLE | AREA
  holeId?: string | null;
  courseAreaId?: string | null;
  values: Record<string, unknown>;
  notes?: string | null;
}

export async function createRecord(input: RecordInput) {
  if (!(await requireManager())) return { error: "Manager only." };
  const courseId = await requireCourseId();
  const scope = (input.scope || "COURSE") as RecordScope;
  await prisma.dataRecord.create({
    data: {
      courseId,
      categoryKey: input.categoryKey,
      recordedAt: parseDayKey(input.recordedAt),
      scope,
      holeId: scope === "HOLE" ? input.holeId ?? null : null,
      courseAreaId: scope === "AREA" ? input.courseAreaId ?? null : null,
      source: "MANUAL",
      values: (input.values ?? {}) as Prisma.InputJsonValue,
      notes: input.notes || null,
    },
  });
  revalidatePath("/manage/data");
  return { ok: true };
}

export async function updateRecord(id: string, input: RecordInput) {
  if (!(await requireManager())) return { error: "Manager only." };
  const courseId = await requireCourseId();
  const scope = (input.scope || "COURSE") as RecordScope;
  await prisma.dataRecord.update({
    where: { id },
    data: {
      recordedAt: parseDayKey(input.recordedAt),
      scope,
      holeId: scope === "HOLE" ? input.holeId ?? null : null,
      courseAreaId: scope === "AREA" ? input.courseAreaId ?? null : null,
      values: (input.values ?? {}) as Prisma.InputJsonValue,
      notes: input.notes || null,
    },
  });
  revalidatePath("/manage/data");
  return { ok: true };
}

export async function deleteRecord(id: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  const courseId = await requireCourseId();
  await prisma.dataRecord.deleteMany({ where: { id, courseId } });
  revalidatePath("/manage/data");
  return { ok: true };
}

export interface ImportRow {
  recordedAt: string; // YYYY-MM-DD
  values: Record<string, unknown>;
  notes?: string | null;
}

// Bulk insert parsed CSV rows for a category (all course-wide, source CSV).
export async function importRecords(categoryKey: string, rows: ImportRow[]) {
  if (!(await requireManager())) return { error: "Manager only." };
  if (!rows.length) return { error: "No rows to import." };
  if (rows.length > 5000) return { error: "Too many rows (max 5000 per import)." };

  const courseId = await requireCourseId();
  const data = rows.map((r) => ({
    courseId,
    categoryKey,
    recordedAt: parseDayKey(r.recordedAt),
    scope: "COURSE" as const,
    source: "CSV" as const,
    values: (r.values ?? {}) as Prisma.InputJsonValue,
    notes: r.notes || null,
  }));
  const res = await prisma.dataRecord.createMany({ data });
  revalidatePath("/manage/data");
  return { ok: true, count: res.count };
}
