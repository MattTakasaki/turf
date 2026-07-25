"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Groups of related manager pages, shown as a sub-tab bar under one nav entry.
export const MANAGE_GROUPS = [
  {
    key: "tasks",
    label: "Tasks",
    home: "/manage/tasks",
    tabs: [
      { href: "/manage/tasks", label: "Daily Tasks" },
      { href: "/manage/additional", label: "Upcoming Tasks" },
    ],
  },
  {
    key: "data",
    label: "Data",
    home: "/manage/data",
    tabs: [
      { href: "/manage/data", label: "Field Data" },
      { href: "/manage/statistics", label: "Statistics" },
    ],
  },
  {
    key: "staffing",
    label: "Staffing",
    home: "/manage/schedule",
    tabs: [
      { href: "/manage/schedule", label: "Scheduling" },
      { href: "/manage/employees", label: "Crew & Skills" },
      { href: "/manage/trades", label: "Trade Approvals" },
    ],
  },
];

export function groupForPath(pathname: string) {
  return MANAGE_GROUPS.find((g) => g.tabs.some((t) => pathname === t.href || pathname.startsWith(t.href + "/")));
}

export function ManageTabs() {
  const pathname = usePathname();
  const group = groupForPath(pathname);
  if (!group) return null;
  return (
    <div className="mb-5 flex flex-wrap gap-1 border-b border-line pb-3">
      {group.tabs.map((t) => {
        const active = pathname === t.href || pathname.startsWith(t.href + "/");
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              active ? "bg-accent text-accent-contrast" : "text-muted hover:bg-panel hover:text-ink"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
