import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { getAuthEmployee, impersonationAllowed } from "./auth";
import { getActiveCourse } from "./tenant";

// Cookie that holds the id of an employee a manager is "viewing as" (dev only).
export const IMPERSONATE_COOKIE = "tt_impersonate";

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

// The EFFECTIVE current user: the real signed-in employee, unless a manager is
// impersonating another employee in dev. Everything downstream (page guards,
// tenant scoping) keys off this.
export const getCurrentUser = cache(async () => {
  const real = await getAuthEmployee();
  if (!real) return null;

  if (impersonationAllowed() && real.isManager) {
    const impId = cookies().get(IMPERSONATE_COOKIE)?.value;
    if (impId && impId !== real.id) {
      const imp = await prisma.employee.findFirst({
        where: { id: impId, orgId: real.orgId }, // never cross orgs
        include: { level: true },
      });
      if (imp) return imp;
    }
  }
  return real;
});

// Employees the dev impersonation switcher can offer: members of the active
// course, within the signed-in manager's org.
export async function getSwitcherEmployees() {
  const real = await getAuthEmployee();
  if (!real || !impersonationAllowed() || !real.isManager) return [];
  const course = await getActiveCourse();
  if (!course) return [];
  return prisma.employee.findMany({
    where: {
      orgId: real.orgId,
      memberships: { some: { courseId: course.id } },
    },
    include: { level: true },
    orderBy: [{ isManager: "desc" }, { name: "asc" }],
  });
}
