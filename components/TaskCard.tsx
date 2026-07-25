import { Chip, LevelBadge, PriorityBadge } from "@/components/ui";
import { ActionButton } from "@/components/ActionButton";
import { deleteTask } from "@/app/actions/tasks";
import { prettyDay } from "@/lib/dates";

export type TaskCardData = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  priority: number;
  estMinutes: number | null;
  dueDate: Date | null;
  minLevel: { name: string; color: string } | null;
  courseArea: { name: string } | null;
  requiredSkills: { skill: { name: string } }[];
  tags: { tag: { name: string; color: string } }[];
};

export function TaskCard({ task }: { task: TaskCardData }) {
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ink">{task.title}</span>
            <PriorityBadge priority={task.priority} />
          </div>
          {task.description && (
            <p className="mt-1 text-sm text-muted">{task.description}</p>
          )}
        </div>
        <ActionButton
          action={deleteTask}
          args={[task.id]}
          className="btn-ghost"
          confirm={`Delete "${task.title}"?`}
        >
          Delete
        </ActionButton>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Chip tone="neutral">{task.category}</Chip>
        {task.minLevel && (
          <LevelBadge name={`≥ ${task.minLevel.name}`} color={task.minLevel.color} />
        )}
        {task.courseArea && <Chip>{task.courseArea.name}</Chip>}
        {task.dueDate && <Chip tone="warn">Due {prettyDay(task.dueDate)}</Chip>}
        {task.estMinutes != null && <Chip>{task.estMinutes} min</Chip>}
        {task.requiredSkills.map((rs) => (
          <Chip key={rs.skill.name} tone="accent">
            {rs.skill.name}
          </Chip>
        ))}
        {task.tags.map((t) => (
          <Chip key={t.tag.name} color={t.tag.color}>
            #{t.tag.name}
          </Chip>
        ))}
      </div>
    </div>
  );
}
