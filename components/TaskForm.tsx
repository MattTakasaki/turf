"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createTask } from "@/app/actions/tasks";

type Opt = { id: string; name: string };
type Skill = { id: string; name: string; category: string };

export function TaskForm({
  scheduleType,
  categories,
  levels,
  areas,
  skills,
}: {
  scheduleType: "STANDARD_DAILY" | "ADDITIONAL";
  categories: readonly string[];
  levels: Opt[];
  areas: Opt[];
  skills: Skill[];
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const byCat: Record<string, Skill[]> = {};
  for (const s of skills) (byCat[s.category] ??= []).push(s);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const r = await createTask(fd);
      if (r?.error) window.alert(r.error);
      else {
        formRef.current?.reset();
        setOpen(false);
        router.refresh();
      }
    });
  }

  if (!open) {
    return (
      <button className="btn-primary" onClick={() => setOpen(true)}>
        + New {scheduleType === "ADDITIONAL" ? "upcoming task" : "daily task"}
      </button>
    );
  }

  const labelCls = "mb-1 block text-sm font-medium text-muted";

  return (
    <form ref={formRef} onSubmit={onSubmit} className="card space-y-4 p-5">
      <input type="hidden" name="scheduleType" value={scheduleType} />

      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className={labelCls}>Title *</span>
          <input name="title" required className="w-full" />
        </label>
        <label>
          <span className={labelCls}>Category *</span>
          <select name="category" required className="w-full">
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>

      <label className="block">
        <span className={labelCls}>Description</span>
        <textarea name="description" rows={2} className="w-full" />
      </label>

      <div className="grid gap-3 sm:grid-cols-3">
        <label>
          <span className={labelCls}>Min. level</span>
          <select name="minLevelId" className="w-full">
            <option value="">Any level</option>
            {levels.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </label>
        <label>
          <span className={labelCls}>Course area</span>
          <select name="courseAreaId" className="w-full">
            <option value="">None</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </label>
        <label>
          <span className={labelCls}>Priority</span>
          <select name="priority" defaultValue="2" className="w-full">
            <option value="1">High</option>
            <option value="2">Normal</option>
            <option value="3">Low</option>
          </select>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {scheduleType === "ADDITIONAL" && (
          <label>
            <span className={labelCls}>Due date *</span>
            <input type="date" name="dueDate" required className="w-full" />
          </label>
        )}
        <label>
          <span className={labelCls}>Est. minutes</span>
          <input type="number" name="estMinutes" min="0" className="w-full" />
        </label>
      </div>

      <div>
        <span className={labelCls}>Required skills</span>
        <div className="grid gap-x-4 gap-y-1.5 rounded-xl border border-line bg-panel/40 p-3 sm:grid-cols-2">
          {Object.entries(byCat).map(([cat, list]) => (
            <div key={cat}>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-faint">
                {cat}
              </div>
              {list.map((s) => (
                <label
                  key={s.id}
                  className="flex items-center gap-2 py-0.5 text-sm text-ink"
                >
                  <input type="checkbox" name="skillIds" value={s.id} />
                  {s.name}
                </label>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Saving…" : "Create task"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}
