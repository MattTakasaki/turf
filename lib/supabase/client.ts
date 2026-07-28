"use client";

// Browser Supabase client for the login form. Uses the publishable key that
// Next.js inlines from NEXT_PUBLIC_*; all access is RLS-constrained.

import { createBrowserClient } from "@supabase/ssr";

export function createSupabaseBrowser() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
