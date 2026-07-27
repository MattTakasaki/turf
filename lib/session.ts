import { cookies } from "next/headers";
import { prisma } from "./db";
import { getActiveCourse } from "./tenant";

export const UID_COOKIE = "gwms_uid";

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

// No real auth yet: the "current user" is whoever is selected in the role
// switcher, stored in a cookie. Defaults to a manager so the app opens on a
// fully-featured view. Scoped to the active course's organization so the
// switcher can never surface another tenant's staff.
//
// When Supabase Auth lands this resolves from the session's authUserId
// instead, and RLS enforces the same boundary in the database.
export async function getCurrentUser() {
  const course = await getActiveCourse();
  if (!course) return null;
  const orgId = course.orgId;

  const uid = cookies().get(UID_COOKIE)?.value;
  let user = uid
    ? await prisma.employee.findFirst({
        where: { id: uid, orgId },
        include: { level: true },
      })
    : null;
  if (!user) {
    user = await prisma.employee.findFirst({
      where: { orgId, isManager: true },
      include: { level: true },
    });
  }
  return user;
}

/** Staff selectable in the role switcher: members of the active course. */
export async function getSwitcherEmployees() {
  const course = await getActiveCourse();
  if (!course) return [];
  return prisma.employee.findMany({
    where: {
      orgId: course.orgId,
      memberships: { some: { courseId: course.id } },
    },
    include: { level: true },
    orderBy: [{ isManager: "desc" }, { name: "asc" }],
  });
}
