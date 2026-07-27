import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getActiveCourse } from "@/lib/tenant";
import {
  todayKey,
  parseDayKey,
  toDayString,
  addDays,
  prettyDay,
} from "@/lib/dates";
import { PageHeader, EmptyState } from "@/components/ui";
import { DailyBoard, BoardEmployee, BoardTask } from "@/components/DailyBoard";

export default async function BoardPage({
  searchParams,
}: {
  searchParams: { date?: string };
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

  const date = searchParams.date ? parseDayKey(searchParams.date) : todayKey();
  const dateStr = toDayString(date);

  const [shifts, tasks] = await Promise.all([
    prisma.shift.findMany({
      where: { courseId, date },
      include: {
        employee: {
          include: { level: true, skills: { where: { status: "APPROVED" } } },
        },
      },
    }),
    prisma.task.findMany({
      where: {
        courseId,
        active: true,
        OR: [
          { scheduleType: "STANDARD_DAILY" },
          { scheduleType: "ADDITIONAL", dueDate: date },
        ],
      },
      include: {
        minLevel: true,
        courseArea: true,
        requiredSkills: { include: { skill: true } },
        assignments: { where: { date }, include: { employee: true } },
      },
      orderBy: [{ priority: "asc" }, { title: "asc" }],
    }),
  ]);

  const employees: BoardEmployee[] = shifts
    .map((s) => ({
      id: s.employee.id,
      name: s.employee.name,
      levelRank: s.employee.level.rank,
      levelName: s.employee.level.name,
      levelColor: s.employee.level.color,
      skillIds: s.employee.skills.map((es) => es.skillId),
    }))
    .sort((a, b) => b.levelRank - a.levelRank || a.name.localeCompare(b.name));

  const boardTasks: BoardTask[] = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    category: t.category,
    priority: t.priority,
    scheduleType: t.scheduleType,
    minLevelRank: t.minLevel?.rank ?? null,
    requiredSkillIds: t.requiredSkills.map((rs) => rs.skillId),
    requiredSkillNames: t.requiredSkills.map((rs) => rs.skill.name),
    areaName: t.courseArea?.name ?? null,
    assignments: t.assignments.map((a) => ({
      id: a.id,
      employeeId: a.employeeId,
      employeeName: a.employee.name,
      status: a.status,
    })),
  }));

  const prev = toDayString(addDays(date, -1));
  const next = toDayString(addDays(date, 1));

  return (
    <div>
      <PageHeader
        title="Daily Board"
        subtitle="Drag crew onto tasks. Green = qualified, amber = under-qualified (still allowed, flagged with ⚠)."
        action={
          <div className="flex items-center gap-2">
            <Link href={`/manage/board?date=${prev}`} className="btn-secondary">←</Link>
            <Link href="/manage/board" className="btn-secondary">Today</Link>
            <Link href={`/manage/board?date=${next}`} className="btn-secondary">→</Link>
          </div>
        }
      />
      <p className="-mt-3 mb-6 text-sm font-medium text-muted">{prettyDay(date)}</p>

      <DailyBoard dateStr={dateStr} employees={employees} tasks={boardTasks} />
    </div>
  );
}
