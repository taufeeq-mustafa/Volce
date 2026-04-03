import type { ReactNode } from "react";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { DashboardNav } from "@/components/auth/DashboardNav";
import type { SessionUser } from "@/lib/auth";

const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Admin",
  REVIEWER: "Reviewer",
};

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const user = session.user as SessionUser;
  const isAdmin = user.role === "ADMIN";

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* ------------------------------------------------------------------ */}
      {/* Sidebar                                                             */}
      {/* ------------------------------------------------------------------ */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-gray-200 bg-white md:flex">
        {/* Logo */}
        <div className="flex h-14 items-center gap-2 border-b border-gray-100 px-4">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-black">
            <span className="text-xs font-bold text-white">V</span>
          </span>
          <span className="text-sm font-semibold tracking-tight text-gray-900">
            Veloce
          </span>
        </div>

        {/* Nav */}
        <DashboardNav isAdmin={isAdmin} />

        {/* User info */}
        <div className="border-t border-gray-100 px-3 py-3">
          <div className="mb-1 px-3">
            <p className="truncate text-sm font-medium text-gray-900">
              {user.name ?? user.email}
            </p>
            <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
              {ROLE_LABEL[user.role] ?? user.role}
            </span>
          </div>
          <SignOutButton />
        </div>
      </aside>

      {/* ------------------------------------------------------------------ */}
      {/* Mobile top bar                                                      */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-gray-200 bg-white px-4 md:hidden">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-black">
              <span className="text-xs font-bold text-white">V</span>
            </span>
            <span className="text-sm font-semibold text-gray-900">Veloce</span>
          </div>
          {/* Mobile nav links */}
          <nav className="flex items-center gap-1" aria-label="Main navigation">
            <Link
              href="/dashboard/pipeline"
              className="rounded-md px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100"
            >
              Pipeline
            </Link>
            {isAdmin && (
              <Link
                href="/dashboard/analytics"
                className="rounded-md px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                Analytics
              </Link>
            )}
          </nav>
        </header>

        {/* Page content */}
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
