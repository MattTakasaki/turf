import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getActiveCourse } from "@/lib/tenant";
import { todayKey } from "@/lib/dates";
import { PageHeader, EmptyState } from "@/components/ui";
import { TaskForm } from "@/components/TaskForm";
import { TaskCard } from "@/components/TaskCard";
import { TASK_CATEGORIES } from "@/lib/types";

export default async function AdditionalTasksPage() {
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

  const today = todayKey();
  const [tasks, levels, areas, skills] = await Promise.all([
    prisma.task.findMany({
      where: { courseId, scheduleType: "ADDITIONAL", active: true },
      include: {
        minLevel: true,
        courseArea: true,
        requiredSkills: { include: { skill: true } },
        tags: { include: { tag: true } },
      },
      orderBy: [{ dueDate: "asc" }, { priority: "asc" }],
    }),
    prisma.level.findMany({ where: { orgId }, orderBy: { rank: "asc" } }),
    prisma.courseArea.findMany({ where: { courseId }, orderBy: { name: "asc" } }),
    prisma.skill.findMany({
      where: { orgId },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    }),
  ]);

  const upcoming = tasks.filter((t) => !t.dueDate || t.dueDate >= today);
  const past = tasks.filter((t) => t.dueDate && t.dueDate < today);

  return (
    <div>
      <PageHeader
        title="Upcoming / Additional Tasks"
        subtitle="One-off jobs for a specific day. They appear on the daily board on their due date, alongside the standard tasks."
      />

      <div className="mb-6">
        <TaskForm
          scheduleType="ADDITIONAL"
          categories={TASK_CATEGORIES}
          levels={levels.map((l) => ({ id: l.id, name: l.name }))}
          areas={areas.map((a) => ({ id: a.id, name: a.name }))}
          skills={skills.map((s) => ({ id: s.id, name: s.name, category: s.category }))}
        />
      </div>

      {upcoming.length === 0 ? (
        <EmptyState>No upcoming tasks. Add one above.</EmptyState>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {upcoming.map((t) => (
            <TaskCard key={t.id} task={t} />
          ))}
        </div>
      )}

      {past.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-faint">
            Past due date
          </h2>
          <div className="grid gap-3 opacity-60 lg:grid-cols-2">
            {past.map((t) => (
              <TaskCard key={t.id} task={t} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
