"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { setImpersonation, setActiveCourse, signOut } from "@/app/actions/session";
import { groupForPath } from "@/components/ManageTabs";

type Emp = {
  id: string;
  name: string;
  isManager: boolean;
  level: { name: string; color: string };
};
type CourseOpt = { id: string; name: string };

const EMPLOYEE_LINKS: NavLink[] = [
  { href: "/me", label: "My Day" },
  { href: "/shifts", label: "My Schedule" },
  { href: "/trades", label: "Shift Trades" },
];

// Consolidated: paired pages collapse to one entry, sub-tabs shown per group.
type NavLink = { href: string; label: string; group?: string | null };
const MANAGER_LINKS: NavLink[] = [
  { href: "/manage", label: "Overview", group: null as string | null },
  { href: "/manage/board", label: "Daily Board", group: null },
  { href: "/manage/map", label: "Course Map", group: null },
  { href: "/manage/tasks", label: "Tasks", group: "tasks" },
  { href: "/manage/data", label: "Data", group: "data" },
  { href: "/manage/schedule", label: "Staffing", group: "staffing" },
];

export function Nav({
  user,
  realName,
  impersonating,
  canImpersonate,
  employees,
  courses,
  activeCourseId,
}: {
  user: Emp;
  realName: string;
  impersonating: boolean;
  canImpersonate: boolean;
  employees: Emp[];
  courses: CourseOpt[];
  activeCourseId: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<unknown>) {
    startTransition(async () => {
      await fn();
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
      active ? "bg-accent text-accent-contrast" : "text-muted hover:bg-panel hover:text-ink"
    }`;
  }

  const primary = user.isManager ? MANAGER_LINKS : EMPLOYEE_LINKS;
  const secondary = user.isManager ? EMPLOYEE_LINKS : [];

  return (
    <header className="shrink-0 border-b border-line bg-app">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-xl">⛳</span>
          <span className="text-lg font-bold tracking-tight text-ink">TurfTaktic</span>
        </Link>

        <nav className="flex flex-wrap items-center gap-1">
          {primary.map((l) => (
            <Link key={l.href} href={l.href} className={linkCls(isActive(l.href, l.group ?? null))}>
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

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {/* Course switcher (only when the user belongs to more than one) */}
          {courses.length > 1 ? (
            <select
              value={activeCourseId}
              disabled={pending}
              onChange={(e) => run(() => setActiveCourse(e.target.value))}
              className="max-w-[13rem] text-sm"
              aria-label="Switch course"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          ) : (
            courses[0] && <span className="hidden text-xs text-faint md:inline">{courses[0].name}</span>
          )}

          {/* Dev-only "view as" impersonation */}
          {canImpersonate && (
            <div className="flex items-center gap-1">
              <span className="hidden text-xs text-faint sm:inline">View as</span>
              <select
                value={user.id}
                disabled={pending}
                onChange={(e) => run(() => setImpersonation(e.target.value))}
                className="max-w-[13rem] text-sm"
                aria-label="View as employee (dev)"
                title="Dev-only: view the app as another employee"
              >
                <optgroup label="Managers">
                  {employees.filter((e) => e.isManager).map((e) => (
                    <option key={e.id} value={e.id}>{e.name} · {e.level.name}</option>
                  ))}
                </optgroup>
                <optgroup label="Crew">
                  {employees.filter((e) => !e.isManager).map((e) => (
                    <option key={e.id} value={e.id}>{e.name} · {e.level.name}</option>
                  ))}
                </optgroup>
              </select>
              {impersonating && (
                <button
                  onClick={() => run(() => setImpersonation(""))}
                  className="badge bg-warn/15 text-warn"
                  title="Stop impersonating"
                >
                  as {user.name.split(" ")[0]} ×
                </button>
              )}
            </div>
          )}

          {/* Identity + sign out */}
          <span className="hidden text-sm text-muted lg:inline">{realName}</span>
          <form action={signOut}>
            <button type="submit" className="btn-ghost text-sm">Sign out</button>
          </form>
        </div>
      </div>
    </header>
  );
}
