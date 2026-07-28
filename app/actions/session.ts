"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { IMPERSONATE_COOKIE } from "@/lib/session";
import { getAuthEmployee, impersonationAllowed } from "@/lib/auth";
import { COURSE_COOKIE } from "@/lib/tenant";
import { createSupabaseAction } from "@/lib/supabase/server";

// Sign out of Supabase and clear our app cookies.
export async function signOut() {
  const supabase = createSupabaseAction();
  await supabase.auth.signOut();
  cookies().delete(IMPERSONATE_COOKIE);
  cookies().delete(COURSE_COOKIE);
  redirect("/login");
}

// Switch which of the user's courses is active. Validated against membership.
export async function setActiveCourse(courseId: string) {
  const user = await getAuthEmployee();
  if (!user) return { error: "Not signed in." };
  const member = await prisma.courseMembership.findFirst({
    where: { employeeId: user.id, courseId },
  });
  const fallbackForAdmin =
    !member &&
    (await prisma.course.findFirst({ where: { id: courseId, orgId: user.orgId } }));
  if (!member && !fallbackForAdmin) return { error: "Not a member of that course." };
  cookies().set(COURSE_COOKIE, courseId, { path: "/", sameSite: "lax" });
  revalidatePath("/", "layout");
  return { ok: true };
}

// Dev-only impersonation. Managers can "view as" another employee in their org
// to test different roles. Pass empty string to stop impersonating.
export async function setImpersonation(employeeId: string) {
  if (!impersonationAllowed()) return { error: "Not available." };
  const real = await getAuthEmployee();
  if (!real?.isManager) return { error: "Managers only." };

  if (!employeeId) {
    cookies().delete(IMPERSONATE_COOKIE);
  } else {
    const target = await prisma.employee.findFirst({
      where: { id: employeeId, orgId: real.orgId },
    });
    if (!target) return { error: "Unknown employee." };
    cookies().set(IMPERSONATE_COOKIE, employeeId, { path: "/", sameSite: "lax" });
    // A course a crew member belongs to may differ from the manager's active
    // course; clear the course cookie so it re-resolves for the new identity.
    cookies().delete(COURSE_COOKIE);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
