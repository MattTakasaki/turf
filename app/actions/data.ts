"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { parseDayKey } from "@/lib/dates";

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
  const scope = input.scope || "COURSE";
  await prisma.dataRecord.create({
    data: {
      categoryKey: input.categoryKey,
      recordedAt: parseDayKey(input.recordedAt),
      scope,
      holeId: scope === "HOLE" ? input.holeId ?? null : null,
      courseAreaId: scope === "AREA" ? input.courseAreaId ?? null : null,
      source: "MANUAL",
      values: JSON.stringify(input.values ?? {}),
      notes: input.notes || null,
    },
  });
  revalidatePath("/manage/data");
  return { ok: true };
}

export async function updateRecord(id: string, input: RecordInput) {
  if (!(await requireManager())) return { error: "Manager only." };
  const scope = input.scope || "COURSE";
  await prisma.dataRecord.update({
    where: { id },
    data: {
      recordedAt: parseDayKey(input.recordedAt),
      scope,
      holeId: scope === "HOLE" ? input.holeId ?? null : null,
      courseAreaId: scope === "AREA" ? input.courseAreaId ?? null : null,
      values: JSON.stringify(input.values ?? {}),
      notes: input.notes || null,
    },
  });
  revalidatePath("/manage/data");
  return { ok: true };
}

export async function deleteRecord(id: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.dataRecord.delete({ where: { id } });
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

  const data = rows.map((r) => ({
    categoryKey,
    recordedAt: parseDayKey(r.recordedAt),
    scope: "COURSE",
    source: "CSV",
    values: JSON.stringify(r.values ?? {}),
    notes: r.notes || null,
  }));
  const res = await prisma.dataRecord.createMany({ data });
  revalidatePath("/manage/data");
  return { ok: true, count: res.count };
}
