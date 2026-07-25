"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { checkEligibility } from "@/lib/eligibility";
import { assignEmployee, unassign, cycleAssignmentStatus } from "@/app/actions/board";

export type BoardEmployee = {
  id: string;
  name: string;
  levelRank: number;
  levelName: string;
  levelColor: string;
  skillIds: string[];
};

export type BoardTask = {
  id: string;
  title: string;
  category: string;
  priority: number;
  scheduleType: string;
  minLevelRank: number | null;
  requiredSkillIds: string[];
  requiredSkillNames: string[];
  areaName: string | null;
  assignments: { id: string; employeeId: string; employeeName: string; status: string }[];
};

const STATUS_STYLE: Record<string, string> = {
  ASSIGNED: "bg-panel2 text-muted",
  IN_PROGRESS: "bg-warn/15 text-warn",
  DONE: "bg-accent/15 text-accent",
};

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).join("").slice(0, 2);
}

function EmployeeChip({ emp, taskCount }: { emp: BoardEmployee; taskCount: number }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `emp:${emp.id}`,
    data: { kind: "emp", empId: emp.id },
  });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`flex cursor-grab touch-none items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-card transition-colors hover:border-line2 active:cursor-grabbing ${
        isDragging ? "opacity-30" : ""
      }`}
      style={{ borderLeftColor: emp.levelColor, borderLeftWidth: 3 }}
    >
      <span className="flex items-center gap-2">
        <span
          className="grid h-6 w-6 place-items-center rounded-full text-[0.65rem] font-bold"
          style={{ backgroundColor: `${emp.levelColor}26`, color: emp.levelColor }}
        >
          {initials(emp.name)}
        </span>
        <span className="font-medium text-ink">{emp.name}</span>
      </span>
      <span className="flex items-center gap-1">
        <span
          className="badge"
          style={{ backgroundColor: `${emp.levelColor}26`, color: emp.levelColor }}
        >
          {emp.levelName.split(" ")[0]}
        </span>
        {taskCount > 0 && (
          <span className="badge bg-panel2 text-muted" title="Tasks assigned">
            {taskCount}
          </span>
        )}
      </span>
    </div>
  );
}

function AssignedChip({
  a,
  taskId,
  under,
  onUnassign,
  onCycle,
}: {
  a: { id: string; employeeId: string; employeeName: string; status: string };
  taskId: string;
  under: boolean;
  onUnassign: (id: string) => void;
  onCycle: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `assign:${a.id}`,
    data: { kind: "assign", assignmentId: a.id, employeeId: a.employeeId, fromTaskId: taskId },
  });
  return (
    <div
      ref={setNodeRef}
      className={`flex items-center justify-between gap-2 rounded-lg bg-panel px-2 py-1.5 text-sm ${
        isDragging ? "opacity-30" : ""
      }`}
    >
      <span
        {...listeners}
        {...attributes}
        className="flex flex-1 cursor-grab touch-none items-center gap-1 font-medium text-ink active:cursor-grabbing"
      >
        {a.employeeName}
        {under && (
          <span title="Under-qualified for this task" className="text-warn">
            ⚠
          </span>
        )}
      </span>
      <span className="flex items-center gap-1">
        <button
          onClick={() => onCycle(a.id)}
          className={`badge ${STATUS_STYLE[a.status]}`}
          title="Click to change status"
        >
          {a.status.replace("_", " ").toLowerCase()}
        </button>
        <button
          onClick={() => onUnassign(a.id)}
          className="px-1 text-faint hover:text-danger"
          title="Remove"
        >
          ×
        </button>
      </span>
    </div>
  );
}

function TaskColumn({
  task,
  activeEmp,
  onUnassign,
  onCycle,
  empById,
}: {
  task: BoardTask;
  activeEmp: BoardEmployee | null;
  onUnassign: (id: string) => void;
  onCycle: (id: string) => void;
  empById: Map<string, BoardEmployee>;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `task:${task.id}`,
    data: { kind: "task", taskId: task.id },
  });

  const elig = activeEmp
    ? checkEligibility(
        { levelRank: activeEmp.levelRank, skillIds: activeEmp.skillIds },
        { minLevelRank: task.minLevelRank, requiredSkillIds: task.requiredSkillIds }
      )
    : null;
  const alreadyOn = activeEmp
    ? task.assignments.some((x) => x.employeeId === activeEmp.id)
    : false;

  let ring = "border-line";
  if (activeEmp) {
    if (alreadyOn) ring = "border-line opacity-70";
    else if (elig?.eligible) ring = "border-accent/60 bg-accent/[0.06]";
    else ring = "border-warn/60 bg-warn/[0.06]";
  }
  if (isOver) ring += " ring-2 ring-accent";

  return (
    <div ref={setNodeRef} className={`card border-2 p-3 transition-colors ${ring}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-semibold text-ink">{task.title}</div>
          <div className="text-xs text-muted">
            {task.category}
            {task.areaName && ` · ${task.areaName}`}
            {task.scheduleType === "ADDITIONAL" && " · additional"}
          </div>
        </div>
        {task.priority === 1 && (
          <span className="badge bg-danger/15 text-danger">High</span>
        )}
      </div>

      {task.requiredSkillNames.length > 0 && (
        <div className="mt-1 text-xs text-faint">
          Needs: {task.requiredSkillNames.join(", ")}
        </div>
      )}

      <div className="mt-3 space-y-1.5">
        {task.assignments.length === 0 && (
          <div className="rounded-lg border border-dashed border-line py-3 text-center text-xs text-faint">
            Drag crew here
          </div>
        )}
        {task.assignments.map((a) => {
          const emp = empById.get(a.employeeId);
          const under =
            !!emp &&
            !checkEligibility(
              { levelRank: emp.levelRank, skillIds: emp.skillIds },
              { minLevelRank: task.minLevelRank, requiredSkillIds: task.requiredSkillIds }
            ).eligible;
          return (
            <AssignedChip
              key={a.id}
              a={a}
              taskId={task.id}
              under={under}
              onUnassign={onUnassign}
              onCycle={onCycle}
            />
          );
        })}
      </div>
    </div>
  );
}

function RosterZone({
  employees,
  taskCountByEmp,
  removeHint,
}: {
  employees: BoardEmployee[];
  taskCountByEmp: Map<string, number>;
  removeHint: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: "roster", data: { kind: "roster" } });
  return (
    <aside className="lg:sticky lg:top-20 lg:self-start">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-faint">
        Crew working ({employees.length})
      </h2>
      <div
        ref={setNodeRef}
        className={`space-y-2 rounded-xl border-2 border-dashed p-2 transition-colors ${
          removeHint
            ? isOver
              ? "border-danger bg-danger/10"
              : "border-line2"
            : "border-transparent"
        }`}
      >
        {removeHint && (
          <div className="pb-1 text-center text-xs text-danger">
            Drop here to remove from task
          </div>
        )}
        {employees.length === 0 ? (
          <div className="rounded-lg border border-dashed border-line p-4 text-sm text-faint">
            No one is scheduled this day. Build the schedule first.
          </div>
        ) : (
          employees.map((e) => (
            <EmployeeChip key={e.id} emp={e} taskCount={taskCountByEmp.get(e.id) ?? 0} />
          ))
        )}
      </div>
    </aside>
  );
}

export function DailyBoard({
  dateStr,
  employees,
  tasks,
}: {
  dateStr: string;
  employees: BoardEmployee[];
  tasks: BoardTask[];
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const empById = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const assignmentIndex = useMemo(() => {
    const m = new Map<string, { employeeId: string; taskId: string }>();
    for (const t of tasks)
      for (const a of t.assignments) m.set(a.id, { employeeId: a.employeeId, taskId: t.id });
    return m;
  }, [tasks]);
  const taskCountByEmp = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of tasks)
      for (const a of t.assignments) m.set(a.employeeId, (m.get(a.employeeId) ?? 0) + 1);
    return m;
  }, [tasks]);

  const activeEmpId = activeId?.startsWith("emp:")
    ? activeId.slice(4)
    : activeId?.startsWith("assign:")
      ? assignmentIndex.get(activeId.slice(7))?.employeeId
      : undefined;
  const activeEmp = activeEmpId ? empById.get(activeEmpId) ?? null : null;
  const draggingAssignment = !!activeId?.startsWith("assign:");

  function run(fn: () => Promise<any>) {
    start(async () => {
      const r = await fn();
      if (r?.error) window.alert(r.error);
      else router.refresh();
    });
  }

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
  }

  function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const a = e.active.data.current;
    const over = e.over?.data.current;
    if (!a || !over) return;

    if (a.kind === "emp") {
      // Roster chip → task = assign
      if (over.kind === "task") {
        const task = tasks.find((t) => t.id === over.taskId);
        if (task?.assignments.some((x) => x.employeeId === a.empId)) return;
        run(() => assignEmployee(dateStr, over.taskId, a.empId));
      }
      return;
    }

    if (a.kind === "assign") {
      // Assigned chip → roster = remove
      if (over.kind === "roster") {
        run(() => unassign(a.assignmentId));
        return;
      }
      // Assigned chip → different task = move
      if (over.kind === "task" && over.taskId !== a.fromTaskId) {
        const task = tasks.find((t) => t.id === over.taskId);
        if (task?.assignments.some((x) => x.employeeId === a.employeeId)) {
          // already on target; just remove from source
          run(() => unassign(a.assignmentId));
          return;
        }
        run(async () => {
          await unassign(a.assignmentId);
          return assignEmployee(dateStr, over.taskId, a.employeeId);
        });
      }
    }
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="grid gap-6 lg:grid-cols-[17rem_1fr]">
        <RosterZone
          employees={employees}
          taskCountByEmp={taskCountByEmp}
          removeHint={draggingAssignment}
        />

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tasks.length === 0 ? (
            <div className="col-span-full rounded-xl border border-dashed border-line p-8 text-center text-sm text-faint">
              No tasks on the board for this day.
            </div>
          ) : (
            tasks.map((t) => (
              <TaskColumn
                key={t.id}
                task={t}
                activeEmp={activeEmp}
                empById={empById}
                onUnassign={(id) => run(() => unassign(id))}
                onCycle={(id) => run(() => cycleAssignmentStatus(id))}
              />
            ))
          )}
        </div>
      </div>

      <DragOverlay>
        {activeEmp && (
          <div
            className="rounded-lg border border-line2 bg-surface px-3 py-2 text-sm font-medium text-ink shadow-pop"
            style={{ borderLeftColor: activeEmp.levelColor, borderLeftWidth: 3 }}
          >
            {activeEmp.name}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
