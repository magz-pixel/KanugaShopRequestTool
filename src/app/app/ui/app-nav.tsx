"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, LayoutDashboard, Shield } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/data/profile";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: UserRole[];
};

const NAV: NavItem[] = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/requests", label: "Requests", icon: ClipboardList },
  { href: "/app/approvals", label: "Approvals", icon: Shield, roles: ["office_manager", "owner"] },
  { href: "/app/petty-cash", label: "Petty cash", icon: Shield, roles: ["office_manager", "owner"] },
  { href: "/app/owner", label: "Owner", icon: Shield, roles: ["owner"] },
  { href: "/app/admin/users", label: "Users", icon: Shield, roles: ["owner"] },
];

export function AppNav({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const items = NAV.filter((i) => !i.roles || i.roles.includes(role));

  return (
    <nav className="flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-border/70 bg-card/40 p-1 backdrop-blur supports-[backdrop-filter]:bg-card/30">
      {items.map((i) => {
        const active = pathname === i.href || pathname.startsWith(`${i.href}/`);
        const Icon = i.icon;
        return (
          <Link
            key={i.href}
            href={i.href}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground",
              active && "bg-muted text-foreground",
            )}
          >
            <Icon className="h-4 w-4" />
            <span className="whitespace-nowrap">{i.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

