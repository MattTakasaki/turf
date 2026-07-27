"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { parseDayKey, toDayString, weekDays } from "@/lib/dates";
import { generateSchedule } from "@/lib/scheduler";
import { requireCourseId } from "@/lib/tenant";

async function requireManager() {
  const user = await getCurrentUser();
  return user?.isManager ? user : null;
}

export async function setRequirement(
  dateStr: string,
  levelId: string,
  count: number
) {
  if (!(await requireManager())) return { error: "Manager only." };
  const courseId = await requireCourseId();
  const date = parseDayKey(dateStr);
  const safe = Math.max(0, Math.floor(count));
  await prisma.staffingRequirement.upsert({
    where: { courseId_date_levelId: { courseId, date, levelId } },
    create: { courseId, date, levelId, count: safe },
    update: { count: safe },
  });
  revalidatePath("/manage/schedule");
  return { ok: true };
}

// Regenerate all AUTO shifts for a week from targets + availability.
// Manual shifts and any day with an approved trade are preserved.
export async function runAutoSchedule(weekStartStr: string) {
  if (!(await requireManager())) return { error: "Manager only." };

  const courseId = await requireCourseId();
  const start = parseDayKey(weekStartStr);
  const days = weekDays(start);
  const dayStrings = days.map(toDayString);
  const dayEnd = new Date(days[6]);
  dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);

  const [employees, requirements, availability] = await Promise.all([
    // Only staff who are members of this course can be scheduled on it.
    prisma.employee.findMany({
      where: { active: true, memberships: { some: { courseId } } },
      include: { level: true },
    }),
    prisma.staffingRequirement.findMany({
      where: { courseId, date: { gte: days[0], lte: days[6] } },
      include: { level: true },
    }),
    prisma.availability.findMany({
      where: { courseId, date: { gte: days[0], lte: days[6] }, available: true },
    }),
  ]);

  const availSet = new Set(
    availability.map((a) => `${toDayString(a.date)}|${a.employeeId}`)
  );

  const result = generateSchedule({
    days: dayStrings,
    employees: employees.map((e) => ({
      id: e.id,
      name: e.name,
      levelRank: e.level.rank,
    })),
    requirements: requirements.map((r) => ({
      day: toDayString(r.date),
      levelRank: r.level.rank,
      count: r.count,
    })),
    availability: availSet,
  });

  // Replace only AUTO shifts in the window; keep MANUAL ones.
  const manual = await prisma.shift.findMany({
    where: { courseId, date: { gte: days[0], lt: dayEnd }, source: "MANUAL" },
    select: { employeeId: true, date: true },
  });
  const manualKeys = new Set(
    manual.map((m) => `${toDayString(m.date)}|${m.employeeId}`)
  );

  const dayFromString = new Map(dayStrings.map((s, i) => [s, days[i]]));

  await prisma.$transaction([
    prisma.shift.deleteMany({
      where: { courseId, date: { gte: days[0], lt: dayEnd }, source: "AUTO" },
    }),
    ...result.shifts
      .filter((s) => !manualKeys.has(`${s.day}|${s.employeeId}`))
      .map((s) =>
        prisma.shift.create({
          data: {
            courseId,
            employeeId: s.employeeId,
            date: dayFromString.get(s.day)!,
            source: "AUTO",
          },
        })
      ),
  ]);

  revalidatePath("/manage/schedule");
  revalidatePath("/manage/board");
  return { ok: true, shifts: result.shifts.length, shortfalls: result.shortfalls };
}

// Manual toggle of a single employee/day shift.
export async function toggleShift(employeeId: string, dateStr: string) {
  if (!(await requireManager())) return { error: "Manager only." };
  const courseId = await requireCourseId();
  const date = parseDayKey(dateStr);
  const existing = await prisma.shift.findUnique({
    where: { courseId_employeeId_date: { courseId, employeeId, date } },
  });
  if (existing) {
    await prisma.shift.delete({ where: { id: existing.id } });
  } else {
    await prisma.shift.create({
      data: { courseId, employeeId, date, source: "MANUAL" },
    });
  }
  revalidatePath("/manage/schedule");
  revalidatePath("/manage/board");
  return { ok: true };
}
