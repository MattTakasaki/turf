// Server-side Supabase client bound to the request's cookies. This is how the
// app reads the signed-in user's session in server components and server
// actions. Uses the publishable (anon) key; all access is RLS-constrained.

import "./ws-polyfill";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

function env() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }
  return { url, key };
}

/**
 * Read-mostly client for server components. Cookie writes are swallowed
 * because server components cannot set cookies — the middleware handles
 * session refresh. Use createSupabaseAction() from a server action when you
 * need to sign in/out.
 */
export function createSupabaseServer() {
  const cookieStore = cookies();
  const { url, key } = env();
  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {
        // no-op in server components
      },
    },
  });
}

/**
 * Client for server actions / route handlers, where setting cookies IS
 * allowed (sign-in, sign-out).
 */
export function createSupabaseAction() {
  const cookieStore = cookies();
  const { url, key } = env();
  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          cookieStore.set(name, value, options);
        }
      },
    },
  });
}

/** Whether Supabase auth is configured for this deployment. */
export function isAuthConfigured(): boolean {
  return Boolean(
    (process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL) &&
      (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY)
  );
}
