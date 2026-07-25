"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { setCurrentUser } from "@/app/actions/session";
import { groupForPath } from "@/components/ManageTabs";

type Emp = {
  id: string;
  name: string;
  isManager: boolean;
  level: { name: string; color: string };
};

const EMPLOYEE_LINKS = [
  { href: "/me", label: "My Day" },
  { href: "/shifts", label: "My Schedule" },
  { href: "/trades", label: "Shift Trades" },
];

// Consolidated: paired pages collapse to one entry, sub-tabs shown per group.
const MANAGER_LINKS = [
  { href: "/manage", label: "Overview", group: null as string | null },
  { href: "/manage/board", label: "Daily Board", group: null },
  { href: "/manage/map", label: "Course Map", group: null },
  { href: "/manage/tasks", label: "Tasks", group: "tasks" },
  { href: "/manage/data", label: "Data", group: "data" },
  { href: "/manage/schedule", label: "Staffing", group: "staffing" },
];

export function Nav({ user, employees }: { user: Emp; employees: Emp[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function switchUser(id: string) {
    startTransition(async () => {
      await setCurrentUser(id);
      router.refresh();
    });
  }

  function isActive(href: string, group: string | null) {
    if (group) return groupForPath(pathname)?.key === group;
    if (href === "/manage") return pathname === "/manage";
    return pathname === href || pathname.startsWith(href + "/");
  }
  function linkCls(active: boolean) {
    return `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
      active
        ? "bg-accent text-accent-contrast"
        : "text-muted hover:bg-panel hover:text-ink"
    }`;
  }

  // Managers lead with management links; crew see only their own.
  const primary = user.isManager ? MANAGER_LINKS : EMPLOYEE_LINKS;
  const secondary = user.isManager ? EMPLOYEE_LINKS : [];

  return (
    <header className="shrink-0 border-b border-line bg-app">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-xl">⛳</span>
          <span className="text-lg font-bold tracking-tight text-ink">GolfWMS</span>
        </Link>

        <nav className="flex flex-wrap items-center gap-1">
          {primary.map((l) => (
            <Link key={l.href} href={l.href} className={linkCls(isActive(l.href, (l as any).group ?? null))}>
              {l.label}
            </Link>
          ))}
          {secondary.length > 0 && (
            <>
              <span className="mx-1 h-5 w-px bg-line2" />
              {secondary.map((l) => (
                <Link key={l.href} href={l.href} className={linkCls(isActive(l.href, null))}>
                  {l.label}
                </Link>
              ))}
            </>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-xs text-faint sm:inline">Viewing as</span>
          <select
            value={user.id}
            disabled={pending}
            onChange={(e) => switchUser(e.target.value)}
            className="max-w-[15rem] text-sm"
            aria-label="Switch current user"
          >
            <optgroup label="Managers">
              {employees
                .filter((e) => e.isManager)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} · {e.level.name}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Crew">
              {employees
                .filter((e) => !e.isManager)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} · {e.level.name}
                  </option>
                ))}
            </optgroup>
          </select>
        </div>
      </div>
    </header>
  );
}
