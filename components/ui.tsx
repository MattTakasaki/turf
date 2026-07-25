import Link from "next/link";
import { ReactNode } from "react";

export function LevelBadge({ name, color }: { name: string; color: string }) {
  return (
    <span
      className="badge"
      style={{
        backgroundColor: `${color}26`,
        color,
        boxShadow: `inset 0 0 0 1px ${color}55`,
      }}
      title={name}
    >
      <span
        className="inline-block h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: color }}
      />
      {name}
    </span>
  );
}

type ChipTone = "neutral" | "accent" | "warn" | "danger";

const TONE_STYLE: Record<ChipTone, string> = {
  neutral: "bg-panel text-muted ring-1 ring-inset ring-line2",
  accent: "text-accent ring-1 ring-inset",
  warn: "text-warn ring-1 ring-inset",
  danger: "text-danger ring-1 ring-inset",
};

export function Chip({
  children,
  color,
  tone = "neutral",
}: {
  children: ReactNode;
  color?: string;
  tone?: ChipTone;
}) {
  if (color) {
    return (
      <span
        className="badge"
        style={{
          backgroundColor: `${color}1f`,
          color,
          boxShadow: `inset 0 0 0 1px ${color}44`,
        }}
      >
        {children}
      </span>
    );
  }
  const ringColor =
    tone === "accent"
      ? "rgba(61,220,132,0.35)"
      : tone === "warn"
        ? "rgba(242,181,68,0.35)"
        : tone === "danger"
          ? "rgba(242,109,109,0.35)"
          : undefined;
  const bg =
    tone === "accent"
      ? "rgba(61,220,132,0.12)"
      : tone === "warn"
        ? "rgba(242,181,68,0.12)"
        : tone === "danger"
          ? "rgba(242,109,109,0.12)"
          : undefined;
  return (
    <span
      className={`badge ${TONE_STYLE[tone]}`}
      style={ringColor ? { boxShadow: `inset 0 0 0 1px ${ringColor}`, backgroundColor: bg } : undefined}
    >
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line2 bg-surface/50 p-8 text-center text-sm text-faint">
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  href,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  href?: string;
}) {
  const inner = (
    <div className="card h-full p-4 transition-colors hover:border-line2">
      <div className="text-[0.7rem] font-semibold uppercase tracking-wider text-faint">
        {label}
      </div>
      <div className="mt-1.5 text-2xl font-bold text-ink">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
  return href ? (
    <Link href={href} className="block">
      {inner}
    </Link>
  ) : (
    inner
  );
}

const PRIORITY_STYLE: Record<number, { label: string; tone: ChipTone }> = {
  1: { label: "High", tone: "danger" },
  2: { label: "Normal", tone: "neutral" },
  3: { label: "Low", tone: "neutral" },
};

export function PriorityBadge({ priority }: { priority: number }) {
  const p = PRIORITY_STYLE[priority] ?? PRIORITY_STYLE[2];
  return <Chip tone={p.tone}>{p.label}</Chip>;
}
