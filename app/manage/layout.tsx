import { ManageTabs } from "@/components/ManageTabs";

// Wraps all /manage/* pages. ManageTabs renders a sub-tab bar for grouped
// sections (Tasks, Data, Staffing) and nothing elsewhere. The flex column keeps
// the full-height map page filling the viewport.
export default function ManageLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ManageTabs />
      {children}
    </div>
  );
}
