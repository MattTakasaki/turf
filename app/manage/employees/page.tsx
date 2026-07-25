import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { PageHeader, EmptyState } from "@/components/ui";
import { EmployeeManager } from "@/components/EmployeeManager";

export default async function CrewPage() {
  const user = await getCurrentUser();
  if (!user?.isManager) {
    return <EmptyState>Manager view. Switch to a manager to see this.</EmptyState>;
  }

  const [employees, levels, skills] = await Promise.all([
    prisma.employee.findMany({
      include: { level: true, skills: { where: { status: "APPROVED" } } },
      orderBy: [{ isManager: "desc" }, { level: { rank: "desc" } }, { name: "asc" }],
    }),
    prisma.level.findMany({ orderBy: { rank: "asc" } }),
    prisma.skill.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
  ]);

  return (
    <div>
      <PageHeader
        title="Crew & Skills"
        subtitle="Set each person's overall level and approve the individual skills that qualify them for specific tasks."
      />

      <div className="grid gap-3 lg:grid-cols-2">
        {employees.map((e) => (
          <EmployeeManager
            key={e.id}
            employee={{
              id: e.id,
              name: e.name,
              email: e.email,
              levelId: e.levelId,
              isManager: e.isManager,
            }}
            levels={levels.map((l) => ({ id: l.id, name: l.name, color: l.color, rank: l.rank }))}
            skills={skills.map((s) => ({ id: s.id, name: s.name, category: s.category }))}
            heldSkillIds={e.skills.map((es) => es.skillId)}
          />
        ))}
      </div>
    </div>
  );
}
