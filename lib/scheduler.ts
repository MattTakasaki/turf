// Greedy fair-fill auto-scheduler.
//
// For each day we try to meet the manager's per-level headcount targets using
// only employees who marked themselves available. Rules:
//   - A requirement for level rank R can be filled by anyone at rank >= R
//     (an over-qualified employee can cover a lower slot; the reverse is not
//     allowed because they may lack the level/skills).
//   - Requirements are filled highest-rank first so scarce senior staff are
//     reserved for the slots that actually need them.
//   - Within a slot, prefer the closest-matching rank, then whoever has the
//     fewest shifts so far this run (fairness), then name for determinism.

export interface SchedulerEmployee {
  id: string;
  name: string;
  levelRank: number;
}

export interface SchedulerRequirement {
  day: string; // YYYY-MM-DD
  levelRank: number;
  count: number;
}

export interface SchedulerInput {
  days: string[];
  employees: SchedulerEmployee[];
  requirements: SchedulerRequirement[];
  // key: `${day}|${employeeId}` present => that employee is available that day
  availability: Set<string>;
}

export interface PlannedShift {
  day: string;
  employeeId: string;
}

export interface Shortfall {
  day: string;
  levelRank: number;
  needed: number;
  filled: number;
}

export interface SchedulerResult {
  shifts: PlannedShift[];
  shortfalls: Shortfall[];
  // total shifts assigned per employee (for reporting fairness)
  loadByEmployee: Record<string, number>;
}

export function generateSchedule(input: SchedulerInput): SchedulerResult {
  const { days, employees, requirements, availability } = input;

  const empById = new Map(employees.map((e) => [e.id, e]));
  const load: Record<string, number> = {};
  for (const e of employees) load[e.id] = 0;

  const shifts: PlannedShift[] = [];
  const shortfalls: Shortfall[] = [];

  for (const day of days) {
    const scheduledToday = new Set<string>();

    const dayReqs = requirements
      .filter((r) => r.day === day && r.count > 0)
      .sort((a, b) => b.levelRank - a.levelRank); // highest rank first

    for (const req of dayReqs) {
      const candidates = employees
        .filter(
          (e) =>
            e.levelRank >= req.levelRank &&
            !scheduledToday.has(e.id) &&
            availability.has(`${day}|${e.id}`)
        )
        .sort(
          (a, b) =>
            a.levelRank - b.levelRank || // closest match first
            load[a.id] - load[b.id] || // fairness
            a.name.localeCompare(b.name)
        );

      const chosen = candidates.slice(0, req.count);
      for (const e of chosen) {
        scheduledToday.add(e.id);
        load[e.id] += 1;
        shifts.push({ day, employeeId: e.id });
      }

      if (chosen.length < req.count) {
        shortfalls.push({
          day,
          levelRank: req.levelRank,
          needed: req.count,
          filled: chosen.length,
        });
      }
    }
  }

  // Keep only real employees in the load report.
  const loadByEmployee: Record<string, number> = {};
  for (const [id, n] of Object.entries(load)) {
    if (empById.has(id)) loadByEmployee[id] = n;
  }

  return { shifts, shortfalls, loadByEmployee };
}
