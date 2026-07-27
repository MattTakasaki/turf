import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { getActiveCourse } from "@/lib/tenant";
import { prettyDay } from "@/lib/dates";
import { PageHeader, EmptyState, Chip, LevelBadge } from "@/components/ui";
import { ActionButton } from "@/components/ActionButton";
import { decideTrade } from "@/app/actions/trades";
import { TRADE_STATUS_LABELS, TradeStatus } from "@/lib/types";

export default async function TradeApprovalsPage() {
  const user = await getCurrentUser();
  if (!user?.isManager) {
    return <EmptyState>Manager view. Switch to a manager to see this.</EmptyState>;
  }

  const course = await getActiveCourse();
  if (!course) {
    return <EmptyState>No course found. Run `npm run db:seed` to create one.</EmptyState>;
  }
  const courseId = course.id;

  const [pending, recent] = await Promise.all([
    prisma.shiftTrade.findMany({
      where: { courseId, status: "CLAIMED" },
      include: {
        shift: true,
        offeredBy: { include: { level: true } },
        claimedBy: { include: { level: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.shiftTrade.findMany({
      where: { courseId, status: { in: ["APPROVED", "REJECTED", "OPEN"] } },
      include: { shift: true, offeredBy: true, claimedBy: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Trade Approvals"
        subtitle="Approve a claimed shift to reassign it. Approving moves the shift onto the new employee's schedule."
      />

      <h2 className="mb-3 text-lg font-semibold text-ink">
        Awaiting approval ({pending.length})
      </h2>
      {pending.length === 0 ? (
        <EmptyState>Nothing waiting on you right now.</EmptyState>
      ) : (
        <ul className="space-y-2">
          {pending.map((t) => (
            <li key={t.id} className="card flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-[8rem]">
                <div className="font-semibold text-ink">
                  {prettyDay(t.shift.date)}
                </div>
                <div className="text-xs text-muted">
                  {t.shift.startTime}–{t.shift.endTime}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted">{t.offeredBy.name}</span>
                <LevelBadge name={t.offeredBy.level.name} color={t.offeredBy.level.color} />
                <span className="text-faint">→</span>
                <span className="font-medium text-ink">{t.claimedBy?.name}</span>
                {t.claimedBy && (
                  <LevelBadge name={t.claimedBy.level.name} color={t.claimedBy.level.color} />
                )}
              </div>
              {t.note && (
                <span className="text-sm italic text-muted">“{t.note}”</span>
              )}
              <div className="ml-auto flex gap-2">
                <ActionButton action={decideTrade} args={[t.id, true]} className="btn-primary">
                  Approve
                </ActionButton>
                <ActionButton
                  action={decideTrade}
                  args={[t.id, false]}
                  className="btn-danger"
                  confirm="Reject this trade?"
                >
                  Reject
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-faint">
        Recent activity
      </h2>
      {recent.length === 0 ? (
        <EmptyState>No trade activity yet.</EmptyState>
      ) : (
        <ul className="space-y-1.5">
          {recent.map((t) => (
            <li
              key={t.id}
              className="flex items-center justify-between rounded-lg bg-surface px-3 py-2 text-sm"
            >
              <span className="text-muted">
                {prettyDay(t.shift.date)} · {t.offeredBy.name}
                {t.claimedBy ? ` → ${t.claimedBy.name}` : ""}
              </span>
              <Chip color="#64748b">
                {TRADE_STATUS_LABELS[t.status as TradeStatus]}
              </Chip>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
