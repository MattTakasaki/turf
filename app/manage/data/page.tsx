import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getActiveCourse } from "@/lib/tenant";
import { seedMetrics } from "@/prisma/seedMetrics";
import { PageHeader, EmptyState, Chip } from "@/components/ui";
import { DataEntryForm } from "@/components/data/DataEntryForm";
import { CsvImport } from "@/components/data/CsvImport";
import { RecordsTable } from "@/components/data/RecordsTable";
import { MetricFieldDTO, DataRecordDTO } from "@/lib/dataTypes";

export const dynamic = "force-dynamic";

export default async function FieldDataPage({
  searchParams,
}: {
  searchParams: { cat?: string };
}) {
  const user = await getCurrentUser();
  if (!user?.isManager) {
    return <EmptyState>Manager view. Switch to a manager to see this.</EmptyState>;
  }

  const course = await getActiveCourse();
  if (!course) {
    return <EmptyState>No course found. Run `npm run db:seed` to create one.</EmptyState>;
  }
  const courseId = course.id;

  let categories = await prisma.metricCategory.findMany({ orderBy: { sortOrder: "asc" } });
  if (categories.length === 0) {
    await seedMetrics(prisma);
    categories = await prisma.metricCategory.findMany({ orderBy: { sortOrder: "asc" } });
  }

  const activeKey =
    searchParams.cat && categories.some((c) => c.key === searchParams.cat)
      ? searchParams.cat
      : categories[0]?.key;
  const activeCat = categories.find((c) => c.key === activeKey)!;

  const [fieldsRaw, recordsRaw, sections, areas] = await Promise.all([
    prisma.metricField.findMany({ where: { categoryKey: activeKey }, orderBy: { sortOrder: "asc" } }),
    prisma.dataRecord.findMany({
      where: { courseId, categoryKey: activeKey },
      orderBy: [{ recordedAt: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: { hole: { include: { section: true } }, courseArea: true },
    }),
    prisma.courseSection.findMany({
      where: { map: { courseId } },
      orderBy: { sortOrder: "asc" },
      include: { holes: { orderBy: { sortOrder: "asc" } } },
    }),
    prisma.courseArea.findMany({ where: { courseId }, orderBy: { name: "asc" } }),
  ]);

  const fields: MetricFieldDTO[] = fieldsRaw.map((f) => ({
    key: f.key,
    label: f.label,
    unit: f.unit,
    valueType: f.valueType,
    options: (f.options ?? []) as string[],
    ratingMax: f.ratingMax,
  }));

  const records: DataRecordDTO[] = recordsRaw.map((r) => ({
    id: r.id,
    recordedAt: r.recordedAt.toISOString().slice(0, 10),
    scope: r.scope,
    holeId: r.holeId,
    courseAreaId: r.courseAreaId,
    locationLabel: r.hole
      ? `${r.hole.section ? r.hole.section.name + " · " : ""}${r.hole.label}`
      : r.courseArea
        ? r.courseArea.name
        : "Course",
    source: r.source,
    values: (r.values ?? {}) as Record<string, unknown>,
    notes: r.notes,
  }));

  const holes = sections.flatMap((s) =>
    s.holes.map((h) => ({ id: h.id, label: h.label, sectionName: s.name }))
  );
  const areaOpts = areas.map((a) => ({ id: a.id, name: a.name }));

  // latest snapshot: newest record's non-empty values
  const latest = records[0];

  return (
    <div>
      <PageHeader
        title="Field Data"
        subtitle="Track agronomic, operational, and course inputs. Enter manually or import a dated CSV — everything is stored the same way, ready to wire to sensors/APIs later."
      />

      {/* Category tabs */}
      <div className="mb-5 flex flex-wrap gap-1.5">
        {categories.map((c) => (
          <Link
            key={c.key}
            href={`/manage/data?cat=${c.key}`}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              c.key === activeKey
                ? "bg-accent text-accent-contrast"
                : "bg-panel text-muted hover:bg-panel2 hover:text-ink"
            }`}
          >
            {c.label}
          </Link>
        ))}
      </div>

      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink">{activeCat.label}</h2>
        <div className="text-xs text-faint">{records.length} recent entries</div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        <DataEntryForm
          categoryKey={activeKey}
          categoryLabel={activeCat.label}
          fields={fields}
          holes={holes}
          areas={areaOpts}
        />
        <CsvImport categoryKey={activeKey} categoryLabel={activeCat.label} fields={fields} />
      </div>

      {latest && Object.keys(latest.values).length > 0 && (
        <div className="mb-5 card p-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-faint">
            Latest ({latest.recordedAt}{latest.scope !== "COURSE" ? ` · ${latest.locationLabel}` : ""})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {fields
              .filter((f) => latest.values[f.key] !== undefined && latest.values[f.key] !== "")
              .map((f) => (
                <Chip key={f.key}>
                  {f.label}: {formatVal(f, latest.values[f.key])}
                </Chip>
              ))}
          </div>
        </div>
      )}

      <RecordsTable fields={fields} records={records} />
    </div>
  );
}

function safeParse(s: string): Record<string, unknown> {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
}

function formatVal(f: MetricFieldDTO, v: unknown): string {
  if (f.valueType === "boolean") return v ? "Yes" : "No";
  if (f.valueType === "rating") return `${v}/${f.ratingMax ?? 10}`;
  return `${v}${f.unit ? " " + f.unit : ""}`;
}
