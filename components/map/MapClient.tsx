"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type MapWorkspaceType from "./MapWorkspace";

// Leaflet touches `window` at import time, so load the workspace client-only.
const MapWorkspace = dynamic(() => import("./MapWorkspace"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-0 flex-1 items-center justify-center rounded-xl border border-line text-sm text-muted">
      Loading map…
    </div>
  ),
});

export default function MapClient(props: ComponentProps<typeof MapWorkspaceType>) {
  return <MapWorkspace {...props} />;
}
