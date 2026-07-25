"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { grantSkill, revokeSkill, setLevel } from "@/app/actions/employees";

type Level = { id: string; name: string; color: string; rank: number };
type Skill = { id: string; name: string; category: string };

export function EmployeeManager({
  employee,
  levels,
  skills,
  heldSkillIds,
}: {
  employee: { id: string; name: string; email: string; levelId: string; isManager: boolean };
  levels: Level[];
  skills: Skill[];
  heldSkillIds: string[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [addOpen, setAddOpen] = useState(false);
  const held = new Set(heldSkillIds);
  const heldSkills = skills.filter((s) => held.has(s.id));
  const availableSkills = skills.filter((s) => !held.has(s.id));

  const level = levels.find((l) => l.id === employee.levelId);

  function run(fn: () => Promise<{ error?: string } | void>) {
    start(async () => {
      const r = await fn();
      if (r && "error" in r && r.error) window.alert(r.error);
      else router.refresh();
    });
  }

  const availByCat: Record<string, Skill[]> = {};
  for (const s of availableSkills) (availByCat[s.category] ??= []).push(s);

  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="grid h-8 w-8 place-items-center rounded-full text-xs font-bold"
            style={{ backgroundColor: `${level?.color}26`, color: level?.color }}
          >
            {employee.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}
          </span>
          <span className="font-semibold text-ink">{employee.name}</span>
          {employee.isManager && (
            <span className="badge bg-panel text-muted ring-1 ring-inset ring-line2">
              Manager
            </span>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm text-muted">
          Level
          <select
            value={employee.levelId}
            disabled={pending}
            onChange={(e) => run(() => setLevel(employee.id, e.target.value))}
            className="text-sm"
            style={{ borderColor: level?.color }}
          >
            {levels.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {heldSkills.length === 0 && (
          <span className="text-sm text-faint">No skills yet.</span>
        )}
        {heldSkills.map((s) => (
          <button
            key={s.id}
            disabled={pending}
            onClick={() => run(() => revokeSkill(employee.id, s.id))}
            className="badge bg-panel text-muted ring-1 ring-inset ring-line2 transition-colors hover:text-danger hover:ring-danger/50"
            title="Click to remove"
          >
            {s.name} <span className="ml-0.5 opacity-60">×</span>
          </button>
        ))}

        <div className="relative">
          <button
            disabled={pending || availableSkills.length === 0}
            onClick={() => setAddOpen((v) => !v)}
            className="badge text-accent ring-1 ring-inset ring-accent/40 transition-colors hover:bg-accent/10 disabled:opacity-40"
          >
            + Add skill
          </button>
          {addOpen && (
            <div className="absolute z-20 mt-1 max-h-64 w-64 overflow-auto rounded-xl border border-line2 bg-surface p-2 shadow-pop">
              {Object.entries(availByCat).map(([cat, list]) => (
                <div key={cat} className="mb-1">
                  <div className="px-1 py-0.5 text-xs font-semibold uppercase tracking-wide text-faint">
                    {cat}
                  </div>
                  {list.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setAddOpen(false);
                        run(() => grantSkill(employee.id, s.id));
                      }}
                      className="block w-full rounded-lg px-2 py-1.5 text-left text-sm text-ink hover:bg-panel"
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
