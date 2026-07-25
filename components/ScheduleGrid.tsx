"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setRequirement, runAutoSchedule, toggleShift } from "@/app/actions/schedule";

type Level = { id: string; name: string; color: string; rank: number };
type Emp = { id: string; name: string; levelId: string; levelRank: number };

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function ScheduleGrid({
  weekStart,
  days,
  levels,
  employees,
  requirements,
  availability,
  shifts,
}: {
  weekStart: string;
  days: string[];
  levels: Level[];
  employees: Emp[];
  requirements: Record<string, Record<string, number>>;
  availability: Record<string, boolean>;
  shifts: Record<string, string>;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function run(fn: () => Promise<any>) {
    start(async () => {
      const r = await fn();
      if (r?.error) window.alert(r.error);
      else router.refresh();
      return r;
    });
  }

  function doAutoSchedule() {
    start(async () => {
      const r = await runAutoSchedule(weekStart);
      if (r?.error) {
        window.alert(r.error);
      } else {
        const short = r.shortfalls?.length ?? 0;
        setMsg(
          `Generated ${r.shifts} shifts. ` +
            (short === 0
              ? "All staffing targets met."
              : `${short} slot(s) couldn't be filled from available crew.`)
        );
        router.refresh();
      }
    });
  }

  function scheduledCount(day: string, levelId: string) {
    return employees.filter(
      (e) => e.levelId === levelId && shifts[`${day}|${e.id}`]
    ).length;
  }

  const sortedLevels = [...levels].sort((a, b) => b.rank - a.rank);
  const empsByLevel = sortedLevels.map((l) => ({
    level: l,
    emps: employees
      .filter((e) => e.levelId === l.id)
      .sort((a, b) => a.name.localeCompare(b.name)),
  }));

  return (
    <div className="space-y-6">
      {/* Targets + run */}
      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Daily staffing targets</h2>
          <button onClick={doAutoSchedule} disabled={pending} className="btn-primary">
            {pending ? "Working…" : "⚡ Auto-generate shifts"}
          </button>
        </div>
        {msg && (
          <div className="mb-3 rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-accent">
            {msg}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="p-2 text-left font-medium text-faint">Level ⁄ Day</th>
                {days.map((d, i) => (
                  <th key={d} className="p-2 text-center font-medium text-faint">
                    {WD[i]}
                    <div className="text-xs font-normal text-faint">{d.slice(5)}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedLevels.map((l) => (
                <tr key={l.id} className="border-t border-line">
                  <td className="p-2 font-medium" style={{ color: l.color }}>
                    {l.name}
                  </td>
                  {days.map((d) => {
                    const target = requirements[d]?.[l.id] ?? 0;
                    const actual = scheduledCount(d, l.id);
                    const short = actual < target;
                    return (
                      <td key={d} className="p-1 text-center">
                        <input
                          type="number"
                          min={0}
                          defaultValue={target}
                          disabled={pending}
                          onChange={(e) =>
                            run(() =>
                              setRequirement(d, l.id, Number(e.target.value) || 0)
                            )
                          }
                          className="w-14 px-1 py-1 text-center"
                        />
                        <div className={`text-xs ${short ? "text-danger" : "text-faint"}`}>
                          {actual}/{target}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-faint">
          Auto-generate fills each target from available crew (higher levels can
          cover lower slots), balancing shifts fairly. Manual edits below are kept
          when you re-run it.
        </p>
      </section>

      {/* Shift grid */}
      <section className="card p-5">
        <h2 className="mb-4 text-lg font-semibold text-ink">
          Shifts — tap a cell to schedule / unschedule
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="p-2 text-left font-medium text-faint">Employee</th>
                {days.map((d, i) => (
                  <th key={d} className="p-2 text-center font-medium text-faint">
                    {WD[i]}
                    <div className="text-xs font-normal text-faint">{d.slice(5)}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {empsByLevel.map(({ level, emps }) =>
                emps.map((e, idx) => (
                  <tr key={e.id} className="border-t border-line">
                    <td className="whitespace-nowrap p-2">
                      <span className="font-medium text-ink">{e.name}</span>
                      {idx === 0 && (
                        <span
                          className="badge ml-2"
                          style={{
                            backgroundColor: `${level.color}26`,
                            color: level.color,
                          }}
                        >
                          {level.name}
                        </span>
                      )}
                    </td>
                    {days.map((d) => {
                      const key = `${d}|${e.id}`;
                      const scheduled = shifts[key];
                      const avail = availability[key];
                      const isUnavailable = avail === false;
                      return (
                        <td key={d} className="p-1 text-center">
                          <button
                            disabled={pending}
                            onClick={() => run(() => toggleShift(e.id, d))}
                            title={
                              isUnavailable
                                ? "Marked unavailable"
                                : scheduled
                                  ? `Scheduled (${scheduled})`
                                  : "Available"
                            }
                            className={`h-8 w-full rounded-lg text-xs font-semibold transition-colors ${
                              scheduled
                                ? "bg-accent text-accent-contrast hover:bg-accent-strong"
                                : isUnavailable
                                  ? "bg-danger/10 text-danger/60 line-through"
                                  : "bg-panel text-faint hover:bg-panel2 hover:text-muted"
                            }`}
                          >
                            {scheduled
                              ? shifts[key] === "MANUAL"
                                ? "✓ M"
                                : "✓"
                              : isUnavailable
                                ? "off"
                                : "·"}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap gap-4 text-xs text-faint">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded bg-accent" /> Scheduled (M = manual)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded bg-panel" /> Available
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded bg-danger/20" /> Unavailable
          </span>
        </div>
      </section>
    </div>
  );
}
