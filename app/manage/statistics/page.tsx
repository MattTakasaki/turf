import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getActiveCourse } from "@/lib/tenant";
import { computeChartData } from "@/lib/chartServer";
import { CHART_PRESETS } from "@/lib/chartPresets";
import { ChartConfig, ChartType } from "@/lib/chartData";
import { PageHeader, EmptyState } from "@/components/ui";
import { ChartView } from "@/components/statistics/ChartView";
import { ChartBuilder, BuilderCategory } from "@/components/statistics/ChartBuilder";
import { DataExplorer } from "@/components/statistics/DataExplorer";
import { ActionButton } from "@/components/ActionButton";
import { deleteChart } from "@/app/actions/charts";

export const dynamic = "force-dynamic";

export default async function StatisticsPage() {
  const user = await getCurrentUser();
  if (!user?.isManager) {
    return <EmptyState>Manager view. Switch to a manager to see this.</EmptyState>;
  }

  const course = await getActiveCourse();
  if (!course) {
    return <EmptyState>No course found. Run `npm run db:seed` to create one.</EmptyState>;
  }
  const courseId = course.id;

  const [categories, allFields, savedRaw] = await Promise.all([
    prisma.metricCategory.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.metricField.findMany({ orderBy: [{ categoryKey: "asc" }, { sortOrder: "asc" }] }),
    prisma.savedChart.findMany({ where: { courseId }, orderBy: { sortOrder: "asc" } }),
  ]);

  // preset + saved chart data (computed server-side)
  const presetData = await Promise.all(
    CHART_PRESETS.map(async (p) => ({ preset: p, data: await computeChartData(p.config) }))
  );
  const savedData = await Promise.all(
    savedRaw.map(async (s) => {
      const config = s.config as unknown as ChartConfig;
      return { id: s.id, name: s.name, chartType: config.chartType, data: await computeChartData(config) };
    })
  );

  // numeric fields per category, for the builder
  const builderCategories: BuilderCategory[] = categories.map((c) => ({
    key: c.key,
    label: c.label,
    fields: allFields
      .filter((f) => f.categoryKey === c.key && (f.valueType === "number" || f.valueType === "rating"))
      .map((f) => ({ key: f.key, label: f.label, unit: f.unit })),
  }));

  // all fields per category, for the explorer
  const fieldsByCategory: Record<string, { key: string; label: string; unit: string | null; valueType: string; ratingMax: number | null }[]> = {};
  for (const f of allFields) {
    (fieldsByCategory[f.categoryKey] ??= []).push({
      key: f.key,
      label: f.label,
      unit: f.unit,
      valueType: f.valueType,
      ratingMax: f.ratingMax,
    });
  }

  return (
    <div>
      <PageHeader
        title="Statistics"
        subtitle="Visualize your field data. Preset graphs update as you log entries; build and save your own, or explore raw data points."
      />

      {/* Presets */}
      <h2 className="mb-3 text-lg font-semibold text-ink">Preset graphs</h2>
      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        {presetData.map(({ preset, data }) => (
          <div key={preset.key} className="card p-4">
            <div className="mb-2 text-sm font-semibold text-ink">{preset.name}</div>
            <ChartView chartType={preset.config.chartType as ChartType} data={data} height={220} />
          </div>
        ))}
      </div>

      {/* Custom charts */}
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-ink">Custom charts</h2>
      </div>
      <div className="mb-4">
        <ChartBuilder categories={builderCategories} />
      </div>

      {savedData.length > 0 && (
        <div className="mb-8 grid gap-4 lg:grid-cols-2">
          {savedData.map((s) => (
            <div key={s.id} className="card p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="text-sm font-semibold text-ink">{s.name}</div>
                <ActionButton action={deleteChart} args={[s.id]} className="btn-ghost" confirm={`Delete "${s.name}"?`}>
                  ×
                </ActionButton>
              </div>
              <ChartView chartType={s.chartType as ChartType} data={s.data} height={220} />
            </div>
          ))}
        </div>
      )}

      {/* Explorer */}
      <h2 className="mb-3 text-lg font-semibold text-ink">Explore data points</h2>
      <DataExplorer
        categories={categories.map((c) => ({ key: c.key, label: c.label }))}
        fieldsByCategory={fieldsByCategory}
      />
    </div>
  );
}
