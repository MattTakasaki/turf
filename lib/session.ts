import { cookies } from "next/headers";
import { prisma } from "./db";

export const UID_COOKIE = "gwms_uid";

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

// No real auth yet: the "current user" is whoever is selected in the role
// switcher, stored in a cookie. Defaults to a manager so the app opens on a
// fully-featured view.
export async function getCurrentUser() {
  const uid = cookies().get(UID_COOKIE)?.value;
  let user = uid
    ? await prisma.employee.findUnique({
        where: { id: uid },
        include: { level: true },
      })
    : null;
  if (!user) {
    user = await prisma.employee.findFirst({
      where: { isManager: true },
      include: { level: true },
    });
  }
  return user;
}

export async function getSwitcherEmployees() {
  return prisma.employee.findMany({
    include: { level: true },
    orderBy: [{ isManager: "desc" }, { name: "asc" }],
  });
}
