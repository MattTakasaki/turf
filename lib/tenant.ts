import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { getCurrentUser } from "./session";

// Tenancy resolution.
//
// The active org/course are derived from the signed-in (or impersonated)
// employee's CourseMembership rows, so a user can only ever operate on courses
// they belong to. A cookie remembers which of their courses is selected.
// RLS enforces the same boundary at the database level.

export const COURSE_COOKIE = "tt_course";

export type ActiveCourse = NonNullable<Awaited<ReturnType<typeof getActiveCourse>>>;

/** The course the UI is currently operating on, for the current user. */
export const getActiveCourse = cache(async () => {
  const user = await getCurrentUser();
  if (!user) return null;

  const memberships = await prisma.courseMembership.findMany({
    where: { employeeId: user.id, course: { active: true } },
    include: { course: { include: { org: true } } },
    orderBy: { createdAt: "asc" },
  });

  if (memberships.length === 0) {
    // A manager/admin without explicit memberships still needs a course to
    // land on — fall back to the first active course in their org.
    return prisma.course.findFirst({
      where: { orgId: user.orgId, active: true },
      orderBy: { createdAt: "asc" },
      include: { org: true },
    });
  }

  const cookieId = cookies().get(COURSE_COOKIE)?.value;
  const chosen = cookieId
    ? memberships.find((m) => m.courseId === cookieId)
    : undefined;
  return (chosen ?? memberships[0]).course;
});

async function requireCourse() {
  const course = await getActiveCourse();
  if (!course) {
    throw new Error(
      "No active course for the current user. Ensure the account is linked to an employee with a course membership."
    );
  }
  return course;
}

/** Active course id, for direct use in a `where` clause. */
export async function requireCourseId(): Promise<string> {
  return (await requireCourse()).id;
}

/** Organization owning the active course. */
export async function requireOrgId(): Promise<string> {
  return (await requireCourse()).orgId;
}

/** Courses the current user can switch between. */
export async function getSwitcherCourses() {
  const user = await getCurrentUser();
  if (!user) return [];
  const memberships = await prisma.courseMembership.findMany({
    where: { employeeId: user.id, course: { active: true } },
    include: { course: true },
    orderBy: { createdAt: "asc" },
  });
  if (memberships.length) return memberships.map((m) => m.course);
  // Fallback for membership-less admins: all active courses in their org.
  return prisma.course.findMany({
    where: { orgId: user.orgId, active: true },
    orderBy: { name: "asc" },
  });
}
