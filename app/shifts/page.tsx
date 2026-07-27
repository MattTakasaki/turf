import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getActiveCourse } from "@/lib/tenant";
import { todayKey, addDays, prettyDay } from "@/lib/dates";
import { PageHeader, EmptyState, Chip } from "@/components/ui";
import { OfferShiftButton } from "@/components/OfferShiftButton";
import { ActionButton } from "@/components/ActionButton";
import { cancelTrade } from "@/app/actions/trades";
import { TRADE_STATUS_LABELS, TradeStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ShiftsPage() {
  const user = await getCurrentUser();
  if (!user) return <EmptyState>No user selected.</EmptyState>;

  const course = await getActiveCourse();
  if (!course) return <EmptyState>No course found.</EmptyState>;
  const courseId = course.id;

  const today = todayKey();
  const shifts = await prisma.shift.findMany({
    where: { courseId, employeeId: user.id, date: { gte: today, lt: addDays(today, 21) } },
    orderBy: { date: "asc" },
    include: {
      trades: {
        where: { status: { in: ["OPEN", "CLAIMED", "APPROVED"] } },
        include: { claimedBy: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  return (
    <div>
      <PageHeader
        title="My Schedule"
        subtitle="Your next three weeks. Offer up a shift and eligible coworkers can claim it — a manager approves the trade."
      />

      {shifts.length === 0 ? (
        <EmptyState>You have no upcoming shifts.</EmptyState>
      ) : (
        <ul className="space-y-2">
          {shifts.map((s) => {
            const trade = s.trades[0];
            return (
              <li key={s.id} className="card flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-[8rem]">
                  <div className="font-semibold text-ink">{prettyDay(s.date)}</div>
                  <div className="text-sm text-muted">
                    {s.startTime}–{s.endTime}
                  </div>
                </div>

                <div className="ml-auto flex items-center gap-2">
                  {!trade && <OfferShiftButton shiftId={s.id} />}
                  {trade && (
                    <>
                      <Chip tone="warn">
                        {TRADE_STATUS_LABELS[trade.status as TradeStatus]}
                        {trade.claimedBy && ` · ${trade.claimedBy.name}`}
                      </Chip>
                      {(trade.status === "OPEN" || trade.status === "CLAIMED") && (
                        <ActionButton
                          action={cancelTrade}
                          args={[trade.id]}
                          className="btn btn-ghost"
                          confirm="Cancel this shift offer?"
                        >
                          Cancel offer
                        </ActionButton>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
