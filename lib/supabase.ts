// Supabase client wiring.
//
// TWO KEYS, TWO VERY DIFFERENT TRUST LEVELS:
//
//   SUPABASE_SECRET_KEY      (sb_secret_…)      — bypasses Row Level Security.
//                                                 SERVER ONLY. Never expose.
//   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
//                            (sb_publishable_…) — safe in the browser; every
//                                                 query is constrained by RLS.
//
// Prisma remains the primary data layer for relational reads/writes (it owns
// the schema and migrations). Supabase is used for the things Postgres-over-
// Prisma doesn't give us: Auth, Storage and Realtime.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;

/**
 * Admin client — full access, RLS bypassed. Only ever call this from server
 * code (server components, server actions, route handlers, scripts).
 *
 * Throws if it is somehow reached in a browser bundle, so a stray import
 * fails loudly at runtime instead of silently leaking the secret key.
 */
let _admin: SupabaseClient | null = null;
export function supabaseAdmin(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error(
      "supabaseAdmin() was called in the browser. The secret key must never " +
        "reach the client — use supabaseBrowser() instead."
    );
  }
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) {
    throw new Error(
      "Supabase is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY in .env"
    );
  }
  if (!_admin) {
    _admin = createClient(url, secret, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _admin;
}

/**
 * Browser/public client — constrained by RLS. Safe to use in client
 * components. Returns null when no publishable key is configured yet.
 *
 * NOTE: only variables prefixed with NEXT_PUBLIC_ are inlined into the client
 * bundle. `SUPABASE_ANON_KEY` is read here as a convenience for server-side
 * callers, but for real browser usage copy it to
 * NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (it is the publishable key, so that is
 * safe — never do this with the secret key).
 */
let _browser: SupabaseClient | null = null;
export function supabaseBrowser(): SupabaseClient | null {
  const publishable =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.SUPABASE_ANON_KEY;
  const publicUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? url;
  if (!publicUrl || !publishable) return null;
  if (!_browser) _browser = createClient(publicUrl, publishable);
  return _browser;
}

/** True when the server has enough config to talk to Supabase. */
export function isSupabaseConfigured(): boolean {
  return Boolean(url && process.env.SUPABASE_SECRET_KEY);
}
