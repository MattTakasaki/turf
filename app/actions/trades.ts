"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { canTakeShift } from "@/lib/eligibility";
import { requireCourseId } from "@/lib/tenant";

export async function offerShift(shiftId: string, note: string) {
  const user = await getCurrentUser();
  if (!user) return { error: "No current user." };

  const courseId = await requireCourseId();
  // Must be this user's own shift, at the active course.
  const shift = await prisma.shift.findFirst({ where: { id: shiftId, courseId } });
  if (!shift || shift.employeeId !== user.id) {
    return { error: "You can only offer up your own shifts." };
  }
  const existing = await prisma.shiftTrade.findFirst({
    where: { courseId, shiftId, status: { in: ["OPEN", "CLAIMED"] } },
  });
  if (existing) return { error: "This shift is already offered." };

  await prisma.shiftTrade.create({
    data: {
      courseId,
      shiftId,
      offeredById: user.id,
      type: "GIVEAWAY",
      status: "OPEN",
      note: note || null,
    },
  });
  revalidatePath("/trades");
  revalidatePath("/shifts");
  return { ok: true };
}

export async function claimTrade(tradeId: string) {
  const user = await getCurrentUser();
  if (!user) return { error: "No current user." };

  const trade = await prisma.shiftTrade.findUnique({
    where: { id: tradeId },
    include: { offeredBy: { include: { level: true } }, shift: true },
  });
  if (!trade || trade.status !== "OPEN") {
    return { error: "This trade is no longer open." };
  }
  if (trade.offeredById === user.id) {
    return { error: "You can't claim your own shift." };
  }
  if (!canTakeShift(user.level.rank, trade.offeredBy.level.rank)) {
    return { error: "You must be the same level or lower to take this shift." };
  }
  // Can't take a shift on a day you already work.
  const conflict = await prisma.shift.findFirst({
    where: { courseId: trade.courseId, employeeId: user.id, date: trade.shift.date },
  });
  if (conflict) return { error: "You already have a shift that day." };

  await prisma.shiftTrade.update({
    where: { id: tradeId },
    data: { claimedById: user.id, status: "CLAIMED" },
  });
  revalidatePath("/trades");
  revalidatePath("/manage/trades");
  return { ok: true };
}

export async function cancelTrade(tradeId: string) {
  const user = await getCurrentUser();
  if (!user) return { error: "No current user." };
  const trade = await prisma.shiftTrade.findUnique({ where: { id: tradeId } });
  if (!trade || trade.offeredById !== user.id) {
    return { error: "Not your trade to cancel." };
  }
  await prisma.shiftTrade.update({
    where: { id: tradeId },
    data: { status: "CANCELLED" },
  });
  revalidatePath("/trades");
  revalidatePath("/manage/trades");
  return { ok: true };
}

export async function decideTrade(tradeId: string, approve: boolean) {
  const user = await getCurrentUser();
  if (!user?.isManager) return { error: "Manager only." };

  const trade = await prisma.shiftTrade.findUnique({
    where: { id: tradeId },
    include: { shift: true },
  });
  if (!trade || trade.status !== "CLAIMED" || !trade.claimedById) {
    return { error: "Trade is not awaiting approval." };
  }

  if (approve) {
    // State may have changed since the claim: make sure the taker isn't now
    // scheduled on the same day (a shift is unique per employee+date).
    const conflict = await prisma.shift.findFirst({
      where: {
        courseId: trade.courseId,
        employeeId: trade.claimedById,
        date: trade.shift.date,
        id: { not: trade.shiftId },
      },
    });
    if (conflict) {
      return {
        error:
          "The claiming employee now has a conflicting shift that day — trade can't be approved.",
      };
    }
    // Reassign the shift to the claiming employee.
    await prisma.$transaction([
      prisma.shift.update({
        where: { id: trade.shiftId },
        data: { employeeId: trade.claimedById, source: "MANUAL" },
      }),
      prisma.shiftTrade.update({
        where: { id: tradeId },
        data: { status: "APPROVED" },
      }),
    ]);
  } else {
    await prisma.shiftTrade.update({
      where: { id: tradeId },
      data: { status: "REJECTED" },
    });
  }
  revalidatePath("/manage/trades");
  revalidatePath("/trades");
  revalidatePath("/shifts");
  return { ok: true };
}
