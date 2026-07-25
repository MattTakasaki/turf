"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

type Result = { error?: string; ok?: boolean } | void;

export function ActionButton({
  action,
  args = [],
  children,
  className = "btn-secondary",
  confirm,
  disabled,
}: {
  action: (...a: any[]) => Promise<Result>;
  args?: any[];
  children: React.ReactNode;
  className?: string;
  confirm?: string;
  disabled?: boolean;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();

  return (
    <button
      type="button"
      disabled={pending || disabled}
      className={`${className} disabled:opacity-50`}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const r = await action(...args);
          if (r && "error" in r && r.error) {
            window.alert(r.error);
          } else {
            router.refresh();
          }
        });
      }}
    >
      {pending ? "…" : children}
    </button>
  );
}
