import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getActiveCourse } from "@/lib/tenant";
import { todayKey, addDays, prettyDay } from "@/lib/dates";
import { PageHeader, EmptyState, Chip, LevelBadge } from "@/components/ui";
import { ActionButton } from "@/components/ActionButton";
import { OfferShiftButton } from "@/components/OfferShiftButton";
import { claimTrade, cancelTrade } from "@/app/actions/trades";
import { TRADE_STATUS_LABELS, TradeStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TradesPage() {
  const user = await getCurrentUser();
  if (!user) return <EmptyState>No user selected.</EmptyState>;

  const course = await getActiveCourse();
  if (!course) return <EmptyState>No course found.</EmptyState>;
  const courseId = course.id;

  const today = todayKey();

  const [openTrades, myShifts] = await Promise.all([
    prisma.shiftTrade.findMany({
      where: { courseId, status: "OPEN", offeredById: { not: user.id } },
      include: {
        shift: true,
        offeredBy: { include: { level: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.shift.findMany({
      where: { courseId, employeeId: user.id, date: { gte: today, lt: addDays(today, 21) } },
      orderBy: { date: "asc" },
      include: {
        trades: {
          where: { status: { in: ["OPEN", "CLAIMED", "APPROVED"] } },
          include: { claimedBy: true },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
  ]);

  const claimable = openTrades.filter(
    (t) => user.level.rank <= t.offeredBy.level.rank
  );

  return (
    <div>
      <PageHeader
        title="Shift Trades"
        subtitle="Offer up your own shifts, or grab an open shift from a coworker at your level or above. A manager confirms every trade."
      />

      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-ink">
            Available to grab
            <span className="badge bg-panel text-muted ring-1 ring-inset ring-line2">
              {claimable.length}
            </span>
          </h2>
          {claimable.length === 0 ? (
            <EmptyState>No open shifts you&apos;re eligible for right now.</EmptyState>
          ) : (
            <ul className="space-y-2">
              {claimable.map((t) => (
                <li key={t.id} className="card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-ink">
                      {prettyDay(t.shift.date)}
                    </div>
                    <ActionButton
                      action={claimTrade}
                      args={[t.id]}
                      className="btn btn-primary"
                    >
                      Take this shift
                    </ActionButton>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
                    <span>
                      {t.shift.startTime}–{t.shift.endTime}
                    </span>
                    <span className="text-faint">·</span>
                    <span>from {t.offeredBy.name}</span>
                    <LevelBadge
                      name={t.offeredBy.level.name}
                      color={t.offeredBy.level.color}
                    />
                  </div>
                  {t.note && (
                    <p className="mt-2 text-sm italic text-muted">“{t.note}”</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold text-ink">
            My upcoming shifts
          </h2>
          <p className="mb-3 -mt-1 text-sm text-muted">
            Offer up any shift and eligible coworkers can claim it.
          </p>
          {myShifts.length === 0 ? (
            <EmptyState>You have no upcoming shifts.</EmptyState>
          ) : (
            <ul className="space-y-2">
              {myShifts.map((s) => {
                const trade = s.trades[0];
                return (
                  <li
                    key={s.id}
                    className="card flex flex-wrap items-center gap-3 p-4"
                  >
                    <div className="min-w-[7rem]">
                      <div className="font-semibold text-ink">
                        {prettyDay(s.date)}
                      </div>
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
                          {(trade.status === "OPEN" ||
                            trade.status === "CLAIMED") && (
                            <ActionButton
                              action={cancelTrade}
                              args={[trade.id]}
                              className="btn btn-ghost"
                              confirm="Cancel this shift offer?"
                            >
                              Cancel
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
        </section>
      </div>
    </div>
  );
}
