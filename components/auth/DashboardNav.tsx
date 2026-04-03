"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, BarChart2 } from "lucide-react";

interface Props {
  isAdmin: boolean;
}

export function DashboardNav({ isAdmin }: Props) {
  const pathname = usePathname();

  const link = (href: string, label: string, Icon: React.ElementType) => {
    const active = pathname.startsWith(href);
    return (
      <Link
        href={href}
        className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition ${
          active
            ? "bg-gray-100 text-gray-900"
            : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {label}
      </Link>
    );
  };

  return (
    <nav className="flex-1 space-y-0.5 px-3 py-4" aria-label="Main navigation">
      {link("/dashboard/pipeline", "Pipeline", LayoutDashboard)}
      {isAdmin && link("/dashboard/analytics", "Analytics", BarChart2)}
    </nav>
  );
}
