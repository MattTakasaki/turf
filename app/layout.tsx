import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { getCurrentUser, getSwitcherEmployees } from "@/lib/session";
import { getAuthEmployee, impersonationAllowed } from "@/lib/auth";
import { getSwitcherCourses, getActiveCourse } from "@/lib/tenant";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TurfTaktic",
  description: "Superintendent hub for golf-course maintenance.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, real, employees, courses, activeCourse] = await Promise.all([
    getCurrentUser(),
    getAuthEmployee(),
    getSwitcherEmployees(),
    getSwitcherCourses(),
    getActiveCourse(),
  ]);
  const canImpersonate = impersonationAllowed() && Boolean(real?.isManager);

  return (
    <html lang="en" className={inter.variable}>
      <body className="flex h-screen flex-col overflow-hidden font-sans antialiased">
        {user && (
          <Nav
            user={{
              id: user.id,
              name: user.name,
              isManager: user.isManager,
              level: { name: user.level.name, color: user.level.color },
            }}
            realName={real?.name ?? user.name}
            impersonating={Boolean(real && real.id !== user.id)}
            canImpersonate={canImpersonate}
            employees={employees.map((e) => ({
              id: e.id,
              name: e.name,
              isManager: e.isManager,
              level: { name: e.level.name, color: e.level.color },
            }))}
            courses={courses.map((c) => ({ id: c.id, name: c.name }))}
            activeCourseId={activeCourse?.id ?? ""}
          />
        )}
        <main className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col overflow-y-auto px-4 py-6 sm:px-6">
          {children}
        </main>
      </body>
    </html>
  );
}
