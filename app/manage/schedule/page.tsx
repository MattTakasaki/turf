import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getActiveCourse } from "@/lib/tenant";
import {
  startOfWeek,
  parseDayKey,
  toDayString,
  weekDays,
  addDays,
  todayKey,
  prettyDay,
} from "@/lib/dates";
import { PageHeader, EmptyState } from "@/components/ui";
import { ScheduleGrid } from "@/components/ScheduleGrid";

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: { week?: string };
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
  const orgId = course.orgId;

  const start = searchParams.week
    ? startOfWeek(parseDayKey(searchParams.week))
    : startOfWeek(todayKey());
  const days = weekDays(start);
  const dayStrings = days.map(toDayString);
  const weekEndExclusive = addDays(days[6], 1);

  const [levels, employees, requirements, availability, shifts] = await Promise.all([
    prisma.level.findMany({ where: { orgId }, orderBy: { rank: "asc" } }),
    prisma.employee.findMany({
      where: { active: true, orgId, memberships: { some: { courseId } } },
      include: { level: true },
    }),
    prisma.staffingRequirement.findMany({
      where: { courseId, date: { gte: days[0], lte: days[6] } },
    }),
    prisma.availability.findMany({
      where: { courseId, date: { gte: days[0], lte: days[6] } },
    }),
    prisma.shift.findMany({
      where: { courseId, date: { gte: days[0], lt: weekEndExclusive } },
    }),
  ]);

  const reqMap: Record<string, Record<string, number>> = {};
  for (const r of requirements) {
    const d = toDayString(r.date);
    (reqMap[d] ??= {})[r.levelId] = r.count;
  }
  const availMap: Record<string, boolean> = {};
  for (const a of availability) {
    availMap[`${toDayString(a.date)}|${a.employeeId}`] = a.available;
  }
  const shiftMap: Record<string, string> = {};
  for (const s of shifts) {
    shiftMap[`${toDayString(s.date)}|${s.employeeId}`] = s.source;
  }

  const prev = toDayString(addDays(start, -7));
  const next = toDayString(addDays(start, 7));

  return (
    <div>
      <PageHeader
        title="Scheduling"
        subtitle="Set headcount targets by level, auto-generate shifts from crew availability, then fine-tune by hand."
        action={
          <div className="flex items-center gap-2">
            <Link href={`/manage/schedule?week=${prev}`} className="btn-secondary">
              ← Prev
            </Link>
            <Link href="/manage/schedule" className="btn-secondary">
              This week
            </Link>
            <Link href={`/manage/schedule?week=${next}`} className="btn-secondary">
              Next →
            </Link>
          </div>
        }
      />
      <p className="-mt-3 mb-6 text-sm font-medium text-muted">
        Week of {prettyDay(days[0])} – {prettyDay(days[6])}
      </p>

      <ScheduleGrid
        weekStart={dayStrings[0]}
        days={dayStrings}
        levels={levels.map((l) => ({ id: l.id, name: l.name, color: l.color, rank: l.rank }))}
        employees={employees.map((e) => ({
          id: e.id,
          name: e.name,
          levelId: e.levelId,
          levelRank: e.level.rank,
        }))}
        requirements={reqMap}
        availability={availMap}
        shifts={shiftMap}
      />
    </div>
  );
}
