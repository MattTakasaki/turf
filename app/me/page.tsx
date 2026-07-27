import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getActiveCourse } from "@/lib/tenant";
import { todayKey, addDays, prettyDay, toDayString } from "@/lib/dates";
import { LevelBadge, Chip, StatCard, PageHeader, EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function MyDayPage() {
  const user = await getCurrentUser();
  if (!user) return <EmptyState>No user selected.</EmptyState>;

  const today = todayKey();
  const course = await getActiveCourse();
  if (!course) return <EmptyState>No course found.</EmptyState>;
  const courseId = course.id;
  const weekEnd = addDays(today, 7);

  const [shifts, todaysAssignments, skills, openTrades] = await Promise.all([
    prisma.shift.findMany({
      where: { courseId, employeeId: user.id, date: { gte: today, lt: addDays(today, 14) } },
      orderBy: { date: "asc" },
    }),
    prisma.assignment.findMany({
      where: { courseId, employeeId: user.id, date: today },
      include: { task: { include: { courseArea: true } } },
    }),
    prisma.employeeSkill.findMany({
      where: { employeeId: user.id, status: "APPROVED" },
      include: { skill: true },
      orderBy: { skill: { category: "asc" } },
    }),
    prisma.shiftTrade.findMany({
      where: { courseId, status: "OPEN", offeredById: { not: user.id } },
      include: { offeredBy: { include: { level: true } } },
    }),
  ]);

  const shiftsThisWeek = shifts.filter((s) => s.date < weekEnd).length;
  const claimable = openTrades.filter(
    (t) => user.level.rank <= t.offeredBy.level.rank
  );
  const nextShift = shifts[0];
  const firstName = user.name.split(" ")[0];

  const byCategory: Record<string, string[]> = {};
  for (const es of skills) {
    (byCategory[es.skill.category] ??= []).push(es.skill.name);
  }

  return (
    <div>
      <PageHeader
        title={`Hi, ${firstName}`}
        subtitle="Your schedule, tasks, and shift trades at a glance."
        action={<LevelBadge name={user.level.name} color={user.level.color} />}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Next shift"
          value={nextShift ? prettyDay(nextShift.date) : "—"}
          hint={nextShift ? `${nextShift.startTime}–${nextShift.endTime}` : "None scheduled"}
        />
        <StatCard label="Shifts this week" value={shiftsThisWeek} />
        <StatCard label="My skills" value={skills.length} href="#skills" />
        <StatCard
          label="Trades to grab"
          value={claimable.length}
          hint="Open shifts you can take"
          href="/trades"
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2">
          <h2 className="mb-3 text-lg font-semibold text-ink">
            Today&apos;s assignments
          </h2>
          {todaysAssignments.length === 0 ? (
            <EmptyState>
              {shifts.some((s) => toDayString(s.date) === toDayString(today))
                ? "You're scheduled today but not yet placed on any tasks."
                : "You're not scheduled today."}
            </EmptyState>
          ) : (
            <ul className="space-y-2">
              {todaysAssignments.map((a) => (
                <li key={a.id} className="card flex items-center justify-between p-3">
                  <div>
                    <div className="font-medium text-ink">{a.task.title}</div>
                    <div className="text-xs text-muted">
                      {a.task.category}
                      {a.task.courseArea && ` · ${a.task.courseArea.name}`}
                    </div>
                  </div>
                  <Chip>{a.status.replace("_", " ")}</Chip>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mb-3 mt-8 text-lg font-semibold text-ink">
            Upcoming shifts
          </h2>
          {shifts.length === 0 ? (
            <EmptyState>No upcoming shifts scheduled.</EmptyState>
          ) : (
            <ul className="space-y-2">
              {shifts.map((s) => (
                <li key={s.id} className="card flex items-center justify-between p-3">
                  <div className="font-medium text-ink">{prettyDay(s.date)}</div>
                  <div className="text-sm text-muted">
                    {s.startTime}–{s.endTime}
                  </div>
                  <Link href="/shifts" className="btn btn-ghost">
                    Manage
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section id="skills">
          <h2 className="mb-3 text-lg font-semibold text-ink">My skills</h2>
          {skills.length === 0 ? (
            <EmptyState>No approved skills yet. A manager can add them.</EmptyState>
          ) : (
            <div className="card space-y-3 p-4">
              {Object.entries(byCategory).map(([cat, names]) => (
                <div key={cat}>
                  <div className="text-xs font-semibold uppercase tracking-wide text-faint">
                    {cat}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {names.map((n) => (
                      <Chip key={n} tone="accent">
                        {n}
                      </Chip>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
