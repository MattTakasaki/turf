import { prisma } from "./db";
import { buildSeries, ChartConfig, ChartData } from "./chartData";
import { METRIC_CATEGORY_BY_KEY } from "./metrics";
import { requireCourseId } from "./tenant";

// Server-only: fetch the records a chart config needs and build its series.
export async function computeChartData(config: ChartConfig): Promise<ChartData> {
  const cat = METRIC_CATEGORY_BY_KEY[config.categoryKey];
  const fields = config.fieldKeys
    .map((k) => cat?.fields.find((f) => f.key === k))
    .filter((f): f is NonNullable<typeof f> => Boolean(f))
    .map((f) => ({ key: f.key, label: f.label, unit: f.unit ?? null }));
  if (!fields.length) return { points: [], fields: [] };

  const courseId = await requireCourseId();
  const where: { courseId: string; categoryKey: string; recordedAt?: { gte: Date } } = {
    courseId,
    categoryKey: config.categoryKey,
  };
  if (config.days) {
    where.recordedAt = { gte: new Date(Date.now() - config.days * 86400000) };
  }
  const records = await prisma.dataRecord.findMany({
    where,
    orderBy: { recordedAt: "asc" },
    select: { recordedAt: true, values: true },
  });
  return buildSeries(
    records.map((r) => ({
      date: r.recordedAt.toISOString().slice(0, 10),
      values: (r.values ?? {}) as Record<string, unknown>,
    })),
    fields,
    config.aggregate
  );
}

function safeParse(s: string): Record<string, unknown> {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}
