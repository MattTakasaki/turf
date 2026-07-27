import { cookies } from "next/headers";
import { prisma } from "./db";

// Tenancy resolution.
//
// Every course-scoped query must be filtered by the active course, otherwise
// one client would see another's data. Until Supabase Auth lands the active
// course is held in a cookie (like the role switcher); afterwards it will be
// derived from the signed-in user's CourseMembership rows and enforced by RLS
// at the database level too.

export const COURSE_COOKIE = "tt_course";

export type ActiveCourse = NonNullable<Awaited<ReturnType<typeof getActiveCourse>>>;

/** The course the UI is currently operating on. */
export async function getActiveCourse() {
  const id = cookies().get(COURSE_COOKIE)?.value;
  const course = id
    ? await prisma.course.findUnique({ where: { id }, include: { org: true } })
    : null;
  if (course) return course;
  // Fall back to the first active course so a fresh install just works.
  return prisma.course.findFirst({
    where: { active: true },
    orderBy: { createdAt: "asc" },
    include: { org: true },
  });
}

/**
 * The active course id, for use directly in a `where` clause.
 * Throws if no course exists — that means the database was never seeded, and
 * silently returning everything would defeat tenant isolation.
 */
export async function requireCourseId(): Promise<string> {
  const course = await getActiveCourse();
  if (!course) {
    throw new Error(
      "No course found. Run `npm run db:seed` to create an organization and course."
    );
  }
  return course.id;
}

/** The organization owning the active course. */
export async function requireOrgId(): Promise<string> {
  const course = await getActiveCourse();
  if (!course) {
    throw new Error(
      "No course found. Run `npm run db:seed` to create an organization and course."
    );
  }
  return course.orgId;
}

/** Courses the switcher can offer (scoped to the active org). */
export async function getSwitcherCourses() {
  const course = await getActiveCourse();
  if (!course) return [];
  return prisma.course.findMany({
    where: { orgId: course.orgId, active: true },
    orderBy: { name: "asc" },
  });
}
