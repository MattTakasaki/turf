"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import type { ScheduleType } from "@prisma/client";
import { parseDayKey } from "@/lib/dates";
import { requireCourseId } from "@/lib/tenant";

async function requireManager() {
  const user = await getCurrentUser();
  return user?.isManager ? user : null;
}

export async function createTask(formData: FormData) {
  if (!(await requireManager())) return { error: "Manager only." };

  const title = String(formData.get("title") || "").trim();
  const category = String(formData.get("category") || "").trim();
  const scheduleType = String(formData.get("scheduleType") || "STANDARD_DAILY");
  if (!title || !category) return { error: "Title and category are required." };

  const minLevelId = String(formData.get("minLevelId") || "");
  const courseAreaId = String(formData.get("courseAreaId") || "");
  const dueDateStr = String(formData.get("dueDate") || "");
  const estRaw = String(formData.get("estMinutes") || "");
  const priority = Number(formData.get("priority") || 2);
  const description = String(formData.get("description") || "").trim();
  const skillIds = formData.getAll("skillIds").map(String).filter(Boolean);

  const courseId = await requireCourseId();
  await prisma.task.create({
    data: {
      courseId,
      title,
      category,
      scheduleType: scheduleType as ScheduleType,
      description: description || null,
      minLevelId: minLevelId || null,
      courseAreaId: courseAreaId || null,
      dueDate:
        scheduleType === "ADDITIONAL" && dueDateStr ? parseDayKey(dueDateStr) : null,
      estMinutes: estRaw ? Number(estRaw) : null,
      priority,
      requiredSkills: { create: skillIds.map((skillId) => ({ skillId })) },
    },
  });

  revalidatePath("/manage/tasks");
  revalidatePath("/manage/additional");
  revalidatePath("/manage/board");
  return { ok: true };
}

export async function deleteTask(id: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.task.delete({ where: { id } });
  revalidatePath("/manage/tasks");
  revalidatePath("/manage/additional");
  revalidatePath("/manage/board");
  return { ok: true };
}

export async function setTaskActive(id: string, active: boolean) {
  if (!(await requireManager())) return { error: "Manager only." };
  await prisma.task.update({ where: { id }, data: { active } });
  revalidatePath("/manage/tasks");
  revalidatePath("/manage/additional");
  return { ok: true };
}
