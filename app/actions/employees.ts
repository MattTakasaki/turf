"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { requireOrgId, requireCourseId } from "@/lib/tenant";

async function requireManager() {
  const user = await getCurrentUser();
  if (!user?.isManager) return null;
  return user;
}

export async function grantSkill(employeeId: string, skillId: string) {
  const mgr = await requireManager();
  if (!mgr) return { error: "Manager only." };
  await prisma.employeeSkill.upsert({
    where: { employeeId_skillId: { employeeId, skillId } },
    create: { employeeId, skillId, status: "APPROVED", approvedBy: mgr.id },
    update: { status: "APPROVED", approvedBy: mgr.id },
  });
  revalidatePath("/manage/employees");
  return { ok: true };
}

export async function revokeSkill(employeeId: string, skillId: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.employeeSkill.deleteMany({ where: { employeeId, skillId } });
  revalidatePath("/manage/employees");
  return { ok: true };
}

export async function setLevel(employeeId: string, levelId: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.employee.update({ where: { id: employeeId }, data: { levelId } });
  revalidatePath("/manage/employees");
  revalidatePath("/manage/schedule");
  return { ok: true };
}

export async function createEmployee(formData: FormData) {
  if (!(await requireManager())) return { error: "Manager only." };
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const levelId = String(formData.get("levelId") || "");
  if (!name || !email || !levelId) return { error: "Name, email and level are required." };
  const orgId = await requireOrgId();
  const courseId = await requireCourseId();
  const exists = await prisma.employee.findUnique({
    where: { orgId_email: { orgId, email } },
  });
  if (exists) return { error: "That email already exists." };
  // New staff join the active course by default; add more memberships to have
  // them cover other courses in the organization.
  await prisma.employee.create({
    data: {
      orgId,
      name,
      email,
      levelId,
      department: "TURF",
      memberships: { create: { courseId } },
    },
  });
  revalidatePath("/manage/employees");
  return { ok: true };
}
