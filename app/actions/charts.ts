"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { computeChartData } from "@/lib/chartServer";
import { ChartConfig, ChartData } from "@/lib/chartData";
import { requireCourseId } from "@/lib/tenant";

async function requireManager() {
  const user = await getCurrentUser();
  return user?.isManager ? user : null;
}

export async function getSeries(
  config: ChartConfig
): Promise<{ data?: ChartData; error?: string }> {
  if (!(await requireManager())) return { error: "Manager only." };
  return { data: await computeChartData(config) };
}

export async function saveChart(name: string, config: ChartConfig) {
  if (!(await requireManager())) return { error: "Manager only." };
  const nm = name.trim();
  if (!nm) return { error: "Name is required." };
  if (!config.fieldKeys.length) return { error: "Pick at least one metric." };
  const courseId = await requireCourseId();
  const max = await prisma.savedChart.aggregate({
    where: { courseId },
    _max: { sortOrder: true },
  });
  await prisma.savedChart.create({
    data: {
      courseId,
      name: nm,
      chartType: config.chartType,
      config: config as unknown as object,
      sortOrder: (max._max.sortOrder ?? 0) + 1,
    },
  });
  revalidatePath("/manage/statistics");
  return { ok: true };
}

export async function deleteChart(id: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  const courseId = await requireCourseId();
  await prisma.savedChart.deleteMany({ where: { id, courseId } });
  revalidatePath("/manage/statistics");
  return { ok: true };
}

export interface ExplorerRow {
  id: string;
  recordedAt: string;
  locationLabel: string;
  source: string;
  values: Record<string, unknown>;
  notes: string | null;
}

export async function getFilteredRecords(
  categoryKey: string,
  days: number | null
): Promise<{ rows?: ExplorerRow[]; error?: string }> {
  if (!(await requireManager())) return { error: "Manager only." };
  const courseId = await requireCourseId();
  const where: { courseId: string; categoryKey: string; recordedAt?: { gte: Date } } = {
    courseId,
    categoryKey,
  };
  if (days) where.recordedAt = { gte: new Date(Date.now() - days * 86400000) };
  const recs = await prisma.dataRecord.findMany({
    where,
    orderBy: [{ recordedAt: "desc" }, { createdAt: "desc" }],
    take: 300,
    include: { hole: { include: { section: true } }, courseArea: true },
  });
  const rows: ExplorerRow[] = recs.map((r) => ({
    id: r.id,
    recordedAt: r.recordedAt.toISOString().slice(0, 10),
    locationLabel: r.hole
      ? `${r.hole.section ? r.hole.section.name + " · " : ""}${r.hole.label}`
      : r.courseArea
        ? r.courseArea.name
        : "Course",
    source: r.source,
    values: (r.values ?? {}) as Record<string, unknown>,
    notes: r.notes,
  }));
  return { rows };
}

function safeParse(s: string): Record<string, unknown> {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}
