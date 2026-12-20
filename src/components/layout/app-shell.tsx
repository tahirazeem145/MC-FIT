"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  CreditCard,
  Dumbbell,
  IdCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { logoutAction } from "@/lib/auth/actions";
import { USER_ROLES } from "@/lib/constants";
import type { Profile } from "@/types/database";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Members", href: "/members", icon: Users },
  { label: "Memberships", href: "/memberships", icon: IdCard },
  { label: "Payments & Bills", href: "/payments", icon: CreditCard },
  { label: "Reminders", href: "/reminders", icon: Bell },
  { label: "Reports", href: "/reports", icon: BarChart3, ownerOnly: true },
  { label: "Settings", href: "/settings", icon: Settings, ownerOnly: true },
];

function SidebarContent({
  staff,
  pathname,
  onNavigate,
}: {
  staff: Profile;
  pathname: string;
  onNavigate?: () => void;
}) {
  const isOwner = staff.role === USER_ROLES.OWNER;
  const visibleItems = NAV_ITEMS.filter((item) => !item.ownerOnly || isOwner);

  return (
    <div className="flex h-full flex-col bg-[#111111] text-white">
      {/* Brand Logo */}
      <div className="flex items-center gap-3 border-b border-neutral-800 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF6B00] text-white">
          <Dumbbell className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-extrabold tracking-tight text-white">
            MC FIT <span className="text-[#FF6B00]">TRICHY</span>
          </p>
          <p className="text-[10px] uppercase tracking-widest text-neutral-400">
            Gym &amp; Billing
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 px-3 py-4">
        {visibleItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-[#FF6B00] text-white"
                  : "text-neutral-300 hover:bg-[#1C1C1C] hover:text-white"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Staff Profile & Logout */}
      <div className="border-t border-neutral-800 p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">
              {staff.full_name}
            </p>
            <p className="truncate text-xs text-neutral-400">{staff.email}</p>
          </div>
          <Badge
            className={cn(
              "shrink-0 text-[10px] uppercase",
              isOwner
                ? "bg-[#FF6B00] text-white hover:bg-[#FF6B00]"
                : "bg-neutral-800 text-neutral-200 hover:bg-neutral-800"
            )}
          >
            {staff.role}
          </Badge>
        </div>

        <form action={logoutAction}>
          <Button
            type="submit"
            variant="ghost"
            className="w-full justify-start gap-2.5 text-neutral-300 hover:bg-[#1C1C1C] hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </form>
      </div>
    </div>
  );
}

export function AppShell({
  staff,
  children,
}: {
  staff: Profile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#F5F5F5]">
      {/* Fixed Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <SidebarContent staff={staff} pathname={pathname} />
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64">
        {/* Mobile Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#E5E5E5] bg-white px-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#FF6B00] text-white">
              <Dumbbell className="h-4 w-4" />
            </div>
            <span className="text-sm font-extrabold text-[#111111]">
              MC FIT <span className="text-[#FF6B00]">TRICHY</span>
            </span>
          </div>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={
                <Button variant="outline" size="icon" aria-label="Open menu" />
              }
            >
              <Menu className="h-5 w-5" />
            </SheetTrigger>
            <SheetContent side="left" className="w-64 border-0 p-0">
              <SidebarContent
                staff={staff}
                pathname={pathname}
                onNavigate={() => setMobileOpen(false)}
              />
            </SheetContent>
          </Sheet>
        </header>

        <main className="flex-1 p-4 pb-24 sm:p-6 lg:p-8 lg:pb-8">
          {children}
        </main>

        {/* Mobile Bottom Navigation (<= 5 items, 44px+ touch targets) */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#E5E5E5] bg-white/95 backdrop-blur-sm lg:hidden"
        >
          {[
            { label: "Home", href: "/dashboard", icon: LayoutDashboard },
            { label: "Members", href: "/members", icon: Users },
            { label: "Plans", href: "/memberships", icon: IdCard },
            { label: "Pay", href: "/payments", icon: CreditCard },
          ].map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition-colors",
                  isActive ? "text-[#FF6B00]" : "text-neutral-500"
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold text-neutral-500"
          >
            <Menu className="h-5 w-5" />
            <span>More</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
