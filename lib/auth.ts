import { cache } from "react";
import { prisma } from "./db";
import { createSupabaseServer } from "./supabase/server";

// The REAL signed-in employee, resolved from the Supabase Auth session via
// Employee.authUserId. Null when nobody is signed in, or when the signed-in
// auth user has not been linked to an employee record yet.
//
// cache() dedupes this per request: the layout and several helpers all need
// the current user, and without it each call would repeat the Supabase auth
// round-trip and the DB lookup, exhausting the connection pool.
export const getAuthEmployee = cache(async () => {
  const supabase = createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return prisma.employee.findUnique({
    where: { authUserId: user.id },
    include: { level: true },
  });
});

// Dev-only "view as" impersonation is allowed outside production. It never
// grants access beyond what a real manager already has (same org), it only
// changes which of that org's views you see — handy for testing.
export function impersonationAllowed(): boolean {
  return process.env.NODE_ENV !== "production";
}
