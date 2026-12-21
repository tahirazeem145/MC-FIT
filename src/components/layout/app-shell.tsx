"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  CreditCard,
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
import { useSpotlight } from "@/components/auth/use-spotlight";
import { logoutAction } from "@/lib/auth/actions";
import { USER_ROLES } from "@/lib/constants";
import type { Profile } from "@/types/database";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  shortLabel: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    shortLabel: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Members",
    shortLabel: "Members",
    href: "/members",
    icon: Users,
  },
  {
    label: "Memberships",
    shortLabel: "Memberships",
    href: "/memberships",
    icon: IdCard,
  },
  {
    label: "Payments & Bills",
    shortLabel: "Payments",
    href: "/payments",
    icon: CreditCard,
  },
  {
    label: "Reminders",
    shortLabel: "Reminders",
    href: "/reminders",
    icon: Bell,
  },
  {
    label: "Reports",
    shortLabel: "Reports",
    href: "/reports",
    icon: BarChart3,
    ownerOnly: true,
  },
  {
    label: "Settings",
    shortLabel: "Settings",
    href: "/settings",
    icon: Settings,
    ownerOnly: true,
  },
];

export function AppShell({
  staff,
  children,
}: {
  staff: Profile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const spotlightRef = useSpotlight<HTMLDivElement>(true);
  const isOwner = staff.role === USER_ROLES.OWNER;
  const visibleItems = NAV_ITEMS.filter((item) => !item.ownerOnly || isOwner);

  return (
    <div
      ref={spotlightRef}
      style={
        { "--x": "50%", "--y": "18%", "--px": 0, "--py": 0 } as CSSProperties
      }
      className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#09090D] text-[#F7F7FA]"
    >
      {/* Atmospheric Gym Background Image + Dark Obsidian Scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden print:hidden"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/dashboard-bg.png"
          alt=""
          className="h-full w-full scale-105 object-cover object-center opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#09090D]/60 via-[#09090D]/55 to-[#09090D]/80" />
      </div>

      {/* Cursor-Following Warm Orange Ambient Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 print:hidden"
        style={{
          background:
            "radial-gradient(640px circle at var(--x, 50%) var(--y, 18%), rgba(255, 107, 0, 0.20), rgba(255, 107, 0, 0.06) 40%, transparent 72%)",
        }}
      />

      {/* Diagonal Reference Accent Stripes */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-0 h-48 w-48 overflow-hidden opacity-85 print:hidden"
      >
        <div className="h-64 w-4 -translate-x-10 -translate-y-16 rotate-45 bg-[#FF6A00]" />
        <div className="h-64 w-2 -translate-y-64 translate-x-2 rotate-45 bg-[#FF6A00]/70" />
      </div>

      {/* Shared Corporate Obsidian Top Command Bar */}
      <header className="sticky top-0 z-30 border-b border-[#20202A] bg-[#09090D]/85 text-[#F7F7FA] shadow-sm backdrop-blur-md print:hidden">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Brand */}
          <Link href="/dashboard" className="flex shrink-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/mcfit-logo.jpg"
              alt="MC FIT TRICHY"
              className="h-9 w-12 rounded-lg object-cover shadow-sm"
            />
            <div>
              <p className="text-sm font-extrabold leading-none tracking-tight text-[#F7F7FA]">
                MC FIT <span className="text-[#FF6A00]">TRICHY</span>
              </p>
              <p className="mt-1 text-[10px] font-semibold uppercase leading-none tracking-widest text-[#8E8E9B]">
                GYM &amp; BILLING
              </p>
            </div>
          </Link>

          {/* Desktop Horizontal Nav */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {visibleItems.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "whitespace-nowrap rounded-md px-3.5 py-2 text-[13px] font-semibold transition-colors",
                    isActive
                      ? "bg-[#20202A] text-[#FF6A00]"
                      : "text-[#A5A5B2] hover:bg-[#20202A]/50 hover:text-[#F7F7FA]"
                  )}
                >
                  {item.shortLabel}
                </Link>
              );
            })}
          </nav>

          {/* Staff Profile, Sign Out & Mobile Drawer */}
          <div className="flex shrink-0 items-center gap-2.5">
            <div className="hidden items-center gap-2.5 border-r border-[#20202A] pr-3 md:flex">
              <div className="text-right">
                <p className="text-[13px] font-semibold leading-none text-[#F7F7FA]">
                  {staff.full_name}
                </p>
                <p className="mt-1 text-[11px] leading-none text-[#8E8E9B]">
                  {staff.email}
                </p>
              </div>
              <Badge
                className={cn(
                  "rounded-full text-[10px] font-bold uppercase",
                  isOwner
                    ? "bg-[#FF6A00] text-white hover:bg-[#FF6A00]"
                    : "bg-[#20202A] text-[#F7F7FA] hover:bg-[#20202A]"
                )}
              >
                {staff.role}
              </Badge>
            </div>

            <form action={logoutAction} className="hidden lg:block">
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                aria-label="Sign out"
                title="Sign out"
                className="h-9 w-9 text-[#8E8E9B] hover:bg-[#20202A] hover:text-[#F7F7FA]"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </form>

            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Open menu"
                    className="h-10 w-10 bg-[#20202A] text-[#F7F7FA] hover:bg-[#20202A]/80 hover:text-[#FF6A00] lg:hidden"
                  />
                }
              >
                <Menu className="h-5 w-5" />
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-72 border-r border-[#20202A] bg-[#09090D] p-0 text-[#F7F7FA]"
              >
                <div className="flex h-full flex-col">
                  <div className="flex items-center gap-3 border-b border-[#20202A] px-5 py-5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/mcfit-logo.jpg"
                      alt="MC FIT TRICHY"
                      className="h-9 w-12 rounded-lg object-cover shadow-sm"
                    />
                    <div>
                      <p className="text-sm font-extrabold text-white">
                        MC FIT <span className="text-[#FF6A00]">TRICHY</span>
                      </p>
                      <p className="text-[10px] uppercase tracking-widest text-[#8E8E9B]">
                        {staff.role}
                      </p>
                    </div>
                  </div>

                  <nav className="flex-1 space-y-1 px-3 py-4">
                    {visibleItems.map((item) => {
                      const isActive =
                        pathname === item.href ||
                        pathname.startsWith(`${item.href}/`);
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "flex min-h-[44px] items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-colors",
                            isActive
                              ? "bg-[#FF6A00] text-white"
                              : "text-[#A5A5B2] hover:bg-[#20202A] hover:text-white"
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </nav>

                  <div className="border-t border-[#20202A] p-4">
                    <div className="mb-3">
                      <p className="truncate text-sm font-semibold text-white">
                        {staff.full_name}
                      </p>
                      <p className="truncate text-xs text-[#8E8E9B]">
                        {staff.email}
                      </p>
                    </div>
                    <form action={logoutAction}>
                      <Button
                        type="submit"
                        variant="ghost"
                        className="h-11 w-full justify-start gap-2.5 text-[#A5A5B2] hover:bg-[#20202A] hover:text-white"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </Button>
                    </form>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="relative z-10 mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-8">
        {children}
      </main>

      {/* Mobile Bottom Navigation (<= 5 items, 44px+ touch targets) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#20202A] bg-[#09090D]/95 backdrop-blur-md lg:hidden print:hidden"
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
                isActive ? "text-[#FF6A00]" : "text-[#8E8E9B]"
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
          className="flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold text-[#8E8E9B]"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
