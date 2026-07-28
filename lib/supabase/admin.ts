// Service-role Supabase client. Bypasses Row Level Security — SERVER ONLY.
// Used for Auth admin operations (creating/inviting users, seeding) that the
// anon key cannot perform. Never import this into a client component.

import "./ws-polyfill";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let _admin: SupabaseClient | null = null;

export function supabaseAdmin(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error(
      "supabaseAdmin() was called in the browser. The secret key must never reach the client."
    );
  }
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) {
    throw new Error("Supabase admin not configured: set SUPABASE_URL and SUPABASE_SECRET_KEY.");
  }
  if (!_admin) {
    _admin = createClient(url, secret, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _admin;
}
