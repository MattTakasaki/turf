// @supabase/supabase-js (v2.110+) requires a global WebSocket at client
// construction. Node < 22 has none, so provide `ws`. Server-only — never
// imported into edge/browser bundles (those already have WebSocket).
import ws from "ws";

const g = globalThis as unknown as { WebSocket?: unknown };
if (typeof g.WebSocket === "undefined") {
  g.WebSocket = ws;
}
