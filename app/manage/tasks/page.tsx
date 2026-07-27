import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getActiveCourse } from "@/lib/tenant";
import { PageHeader, EmptyState } from "@/components/ui";
import { TaskForm } from "@/components/TaskForm";
import { TaskCard } from "@/components/TaskCard";
import { TASK_CATEGORIES } from "@/lib/types";

export default async function DailyTasksPage() {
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

  const [tasks, levels, areas, skills] = await Promise.all([
    prisma.task.findMany({
      where: { courseId, scheduleType: "STANDARD_DAILY", active: true },
      include: {
        minLevel: true,
        courseArea: true,
        requiredSkills: { include: { skill: true } },
        tags: { include: { tag: true } },
      },
      orderBy: [{ priority: "asc" }, { title: "asc" }],
    }),
    prisma.level.findMany({ where: { orgId }, orderBy: { rank: "asc" } }),
    prisma.courseArea.findMany({ where: { courseId }, orderBy: { name: "asc" } }),
    prisma.skill.findMany({
      where: { orgId },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Standard Daily Tasks"
        subtitle="These recur every day and auto-populate the daily board. Each carries a required level and/or specific skills."
      />

      <div className="mb-6">
        <TaskForm
          scheduleType="STANDARD_DAILY"
          categories={TASK_CATEGORIES}
          levels={levels.map((l) => ({ id: l.id, name: l.name }))}
          areas={areas.map((a) => ({ id: a.id, name: a.name }))}
          skills={skills.map((s) => ({ id: s.id, name: s.name, category: s.category }))}
        />
      </div>

      {tasks.length === 0 ? (
        <EmptyState>No daily tasks yet.</EmptyState>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {tasks.map((t) => (
            <TaskCard key={t.id} task={t} />
          ))}
        </div>
      )}
    </div>
  );
}
