"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { offerShift } from "@/app/actions/trades";

export function OfferShiftButton({ shiftId }: { shiftId: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();

  return (
    <button
      type="button"
      disabled={pending}
      className="btn-secondary"
      onClick={() => {
        const note = window.prompt(
          "Offer up this shift. Add an optional note for coworkers:",
          ""
        );
        if (note === null) return; // cancelled
        start(async () => {
          const r = await offerShift(shiftId, note);
          if (r?.error) window.alert(r.error);
          else router.refresh();
        });
      }}
    >
      {pending ? "…" : "Offer up"}
    </button>
  );
}
