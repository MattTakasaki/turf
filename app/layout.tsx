import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { getCurrentUser, getSwitcherEmployees } from "@/lib/session";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "GolfWMS — Turf Crew Scheduling",
  description: "Workforce management for golf course maintenance crews.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, employees] = await Promise.all([
    getCurrentUser(),
    getSwitcherEmployees(),
  ]);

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
            employees={employees.map((e) => ({
              id: e.id,
              name: e.name,
              isManager: e.isManager,
              level: { name: e.level.name, color: e.level.color },
            }))}
          />
        )}
        <main className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col overflow-y-auto px-4 py-6 sm:px-6">
          {children}
        </main>
      </body>
    </html>
  );
}
