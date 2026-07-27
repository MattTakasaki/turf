import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getActiveCourse } from "@/lib/tenant";
import { todayKey, prettyDay, addDays } from "@/lib/dates";
import { PageHeader, StatCard, EmptyState, Chip } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ManageOverview() {
  const user = await getCurrentUser();
  if (!user?.isManager) {
    return (
      <EmptyState>
        Manager view. Switch to a manager in the top-right selector to see this.
      </EmptyState>
    );
  }

  const course = await getActiveCourse();
  if (!course) {
    return <EmptyState>No course found. Run `npm run db:seed` to create one.</EmptyState>;
  }
  const courseId = course.id;
  const orgId = course.orgId;
  const today = todayKey();

  const [levels, crew, todaysShifts, standardTasks, dueTodayTasks, todaysAssignments, todaysReqs, pendingTrades] =
    await Promise.all([
      prisma.level.findMany({
        where: { orgId },
        orderBy: { rank: "desc" },
        include: { _count: { select: { employees: true } } },
      }),
      prisma.employee.count({
        where: {
          orgId,
          active: true,
          isManager: false,
          memberships: { some: { courseId } },
        },
      }),
      prisma.shift.findMany({
        where: { courseId, date: today },
        include: { employee: { select: { levelId: true } } },
      }),
      prisma.task.count({ where: { courseId, active: true, scheduleType: "STANDARD_DAILY" } }),
      prisma.task.count({
        where: { courseId, active: true, scheduleType: "ADDITIONAL", dueDate: today },
      }),
      prisma.assignment.findMany({ where: { courseId, date: today }, select: { taskId: true } }),
      prisma.staffingRequirement.findMany({ where: { courseId, date: today } }),
      prisma.shiftTrade.count({ where: { courseId, status: "CLAIMED" } }),
    ]);

  const boardTaskCount = standardTasks + dueTodayTasks;
  const assignedTaskIds = new Set(todaysAssignments.map((a) => a.taskId));
  const unassignedApprox = Math.max(0, boardTaskCount - assignedTaskIds.size);

  const scheduledByLevel = new Map<string, number>();
  for (const s of todaysShifts)
    scheduledByLevel.set(s.employee.levelId, (scheduledByLevel.get(s.employee.levelId) ?? 0) + 1);
  const targetByLevel = new Map<string, number>();
  for (const r of todaysReqs) targetByLevel.set(r.levelId, r.count);

  const upcomingAdditional = await prisma.task.findMany({
    where: {
      courseId,
      active: true,
      scheduleType: "ADDITIONAL",
      dueDate: { gte: today, lte: addDays(today, 7) },
    },
    orderBy: { dueDate: "asc" },
    include: { minLevel: true, courseArea: true },
    take: 6,
  });

  return (
    <div>
      <PageHeader
        title="Manager Overview"
        subtitle={`${prettyDay(today)} · organize your crew and today's work`}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Active crew" value={crew} href="/manage/employees" />
        <StatCard label="Scheduled today" value={todaysShifts.length} href="/manage/schedule" />
        <StatCard label="Tasks on board" value={boardTaskCount} href="/manage/board" />
        <StatCard label="Unassigned" value={unassignedApprox} hint="Tasks with no one placed" href="/manage/board" />
        <StatCard label="Trade approvals" value={pendingTrades} hint="Awaiting your sign-off" href="/manage/trades" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink">Crew by level</h2>
            <Link href="/manage/employees" className="btn-ghost">Manage crew</Link>
          </div>
          <div className="space-y-1">
            <div className="grid grid-cols-[1fr_auto_auto] gap-4 border-b border-line pb-2 text-xs font-semibold uppercase tracking-wide text-faint">
              <span>Level</span>
              <span className="text-right">Crew</span>
              <span className="text-right">Today</span>
            </div>
            {levels.map((l) => {
              const sched = scheduledByLevel.get(l.id) ?? 0;
              const target = targetByLevel.get(l.id);
              const short = target != null && sched < target;
              return (
                <div key={l.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 py-1.5">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: l.color }} />
                    <span className="text-sm font-medium text-ink">{l.name}</span>
                  </span>
                  <span className="text-right text-sm text-muted">{l._count.employees}</span>
                  <span className={`text-right text-sm font-medium ${short ? "text-danger" : "text-muted"}`}>
                    {sched}
                    {target != null && <span className="text-faint">/{target}</span>}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-faint">
            &ldquo;Today&rdquo; shows scheduled crew vs. your staffing target per level.
          </p>
        </section>

        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink">Upcoming tasks</h2>
            <Link href="/manage/additional" className="btn-ghost">Manage</Link>
          </div>
          {upcomingAdditional.length === 0 ? (
            <EmptyState>Nothing scheduled in the next 7 days.</EmptyState>
          ) : (
            <ul className="space-y-2">
              {upcomingAdditional.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-ink">{t.title}</span>
                  <span className="flex items-center gap-2 text-muted">
                    {t.courseArea && <Chip>{t.courseArea.name}</Chip>}
                    <span className="text-faint">{t.dueDate ? prettyDay(t.dueDate) : ""}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-6 card p-5">
        <h2 className="mb-3 text-lg font-semibold text-ink">Quick actions</h2>
        <div className="flex flex-wrap gap-2">
          <Link href="/manage/board" className="btn-primary">Open Daily Board</Link>
          <Link href="/manage/schedule" className="btn-secondary">Build Schedule</Link>
          <Link href="/manage/employees" className="btn-secondary">Crew & Skills</Link>
          <Link href="/manage/tasks" className="btn-secondary">Daily Tasks</Link>
          <Link href="/manage/trades" className="btn-secondary">Trade Approvals</Link>
        </div>
      </section>
    </div>
  );
}
