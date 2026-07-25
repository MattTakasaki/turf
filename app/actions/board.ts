"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { parseDayKey } from "@/lib/dates";

async function requireManager() {
  const user = await getCurrentUser();
  return user?.isManager ? user : null;
}

export async function assignEmployee(
  dateStr: string,
  taskId: string,
  employeeId: string
) {
  if (!(await requireManager())) return { error: "Manager only." };
  const date = parseDayKey(dateStr);
  try {
    await prisma.assignment.create({
      data: { date, taskId, employeeId, status: "ASSIGNED" },
    });
  } catch {
    // Unique constraint => already assigned; ignore.
  }
  revalidatePath("/manage/board");
  return { ok: true };
}

export async function unassign(assignmentId: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.assignment.deleteMany({ where: { id: assignmentId } });
  revalidatePath("/manage/board");
  return { ok: true };
}

export async function cycleAssignmentStatus(assignmentId: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  const a = await prisma.assignment.findUnique({ where: { id: assignmentId } });
  if (!a) return { error: "Not found." };
  const next =
    a.status === "ASSIGNED"
      ? "IN_PROGRESS"
      : a.status === "IN_PROGRESS"
        ? "DONE"
        : "ASSIGNED";
  await prisma.assignment.update({
    where: { id: assignmentId },
    data: { status: next },
  });
  revalidatePath("/manage/board");
  return { ok: true };
}
