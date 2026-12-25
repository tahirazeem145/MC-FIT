"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  CreditCard,
  IdCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { logoutAction } from "@/lib/auth/actions";
import { ThemeToggle } from "@/components/layout/theme-toggle";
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

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "MC";
}

export function AppShell({
  staff,
  children,
}: {
  staff: Profile;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const isOwner = staff.role === USER_ROLES.OWNER;
  const visibleItems = NAV_ITEMS.filter((item) => !item.ownerOnly || isOwner);
  const initials = getInitials(staff.full_name);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleGlobalSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      router.push("/members");
      return;
    }
    router.push(`/members?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#0B0D14] text-[#F8FAFC]">
      {/* Subtle Obsidian Gym Atmospheric Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-35 print:hidden"
        style={{
          backgroundImage: "url('/images/obsidian-bg.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-br from-[#0B0D14]/88 via-[#0B0D14]/78 to-[#11131C]/88 print:hidden"
      />

      {/* Desktop Fixed Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[220px] flex-col border-r border-[#262B3D] bg-[#08090E]/95 backdrop-blur-xl lg:flex print:hidden">
        {/* Brand Header */}
        <Link
          href="/dashboard"
          className="flex items-center gap-3 border-b border-[#262B3D]/80 px-5 py-4 transition-opacity hover:opacity-90"
        >
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-[#F97316]/40 bg-[#11131C] shadow-[0_4px_14px_rgba(249,115,22,0.2)]">
            <img
              src="/images/mcfit-logo.jpg"
              alt="MC FIT TRICHY"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-extrabold tracking-tight text-[#F8FAFC]">
              MC FIT <span className="text-[#F97316]">TRICHY</span>
            </p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#94A3B8]">
              Gym Studio
            </p>
          </div>
        </Link>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-5">
          {visibleItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                  isActive
                    ? "bg-gradient-to-r from-[#F97316] to-[#C45600] font-semibold text-white shadow-[0_6px_18px_rgba(249,115,22,0.3)]"
                    : "text-[#94A3B8] hover:bg-[#161923] hover:text-[#F8FAFC]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom Motivation Athlete Card */}
        <div className="p-3.5">
          <div className="relative overflow-hidden rounded-2xl border border-[#262B3D] bg-[#08090E]">
            <img
              src="/images/sidebar-athlete.png"
              alt="Stronger Together"
              className="h-28 w-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-3">
              <p className="text-xs font-bold text-white">
                Stronger Together
              </p>
              <p className="text-[10px] font-semibold text-[#FF8A38]">
                MC FIT TRICHY Studio
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="relative z-10 flex min-h-screen flex-col lg:pl-[220px]">
        {/* Top Utility & Profile Header */}
        <header className="sticky top-0 z-20 border-b border-[#262B3D] bg-[#08090E]/90 backdrop-blur-xl print:hidden">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            {/* Mobile Brand */}
            <div className="flex items-center gap-2.5 lg:hidden">
              <Link href="/dashboard" className="flex items-center gap-2.5">
                <div className="h-9 w-9 overflow-hidden rounded-xl border border-[#F97316]/40 bg-[#11131C]">
                  <img
                    src="/images/mcfit-logo.jpg"
                    alt="MC FIT TRICHY"
                    className="h-full w-full object-cover"
                  />
                </div>
                <span className="text-sm font-extrabold tracking-tight text-[#F8FAFC]">
                  MC FIT <span className="text-[#F97316]">TRICHY</span>
                </span>
              </Link>
            </div>

            {/* Desktop Global Search */}
            <form
              onSubmit={handleGlobalSearch}
              className="relative hidden max-w-md flex-1 lg:block"
            >
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search members, payments..."
                aria-label="Global search"
                className="h-10 w-full rounded-full border border-[#262B3D] bg-[#161923] pr-16 pl-10 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#F97316] focus:outline-none"
              />
              <kbd className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded-md border border-[#262B3D] bg-[#11131C] px-1.5 py-0.5 text-[10px] font-semibold text-[#94A3B8]">
                Ctrl+K
              </kbd>
            </form>

            {/* Right Controls */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              <ThemeToggle />

              <Link
                href="/reminders"
                aria-label="Reminders"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#262B3D] bg-[#161923] text-[#94A3B8] transition-colors hover:border-[#F97316]/50 hover:text-[#F8FAFC]"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-[#F97316]" />
              </Link>

              <div className="hidden items-center gap-2.5 rounded-full border border-[#262B3D] bg-[#161923]/90 py-1 pr-3 pl-1 sm:flex">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#F97316] to-[#C45600] text-xs font-bold text-white">
                  {initials}
                </div>
                <div className="leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span className="max-w-[120px] truncate text-xs font-semibold text-[#F8FAFC]">
                      {staff.full_name}
                    </span>
                    <Badge className="h-4 rounded-full border-none bg-[#F97316]/20 px-1.5 text-[9px] font-bold uppercase text-[#F97316]">
                      {isOwner ? "Owner" : "Trainer"}
                    </Badge>
                  </div>
                </div>
              </div>

              <form action={logoutAction} className="hidden lg:block">
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  className="h-9 rounded-full border border-[#262B3D] bg-[#161923] px-3 text-xs font-semibold text-[#94A3B8] hover:border-[#E11D48]/40 hover:bg-[#E11D48]/10 hover:text-[#F8FAFC]"
                >
                  <LogOut className="mr-1.5 h-3.5 w-3.5" />
                  Sign Out
                </Button>
              </form>

              {/* Mobile Drawer Trigger */}
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Open menu"
                      className="h-10 w-10 rounded-full border border-[#262B3D] bg-[#161923] text-[#F8FAFC] hover:bg-[#1E2331] lg:hidden"
                    />
                  }
                >
                  <Menu className="h-5 w-5" />
                </SheetTrigger>
                <SheetContent
                  side="left"
                  className="w-72 border-[#262B3D] bg-[#08090E] p-0 text-[#F8FAFC]"
                >
                  <div className="flex h-full flex-col">
                    <div className="flex items-center gap-3 border-b border-[#262B3D] px-5 py-4">
                      <div className="h-10 w-10 overflow-hidden rounded-xl border border-[#F97316]/40 bg-[#11131C]">
                        <img
                          src="/images/mcfit-logo.jpg"
                          alt="MC FIT TRICHY"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold tracking-tight text-[#F8FAFC]">
                          MC FIT <span className="text-[#F97316]">TRICHY</span>
                        </p>
                        <Badge className="mt-0.5 border-none bg-[#F97316]/20 text-[10px] font-bold uppercase text-[#F97316]">
                          {isOwner ? "Owner" : "Trainer"}
                        </Badge>
                      </div>
                    </div>

                    <nav className="flex-1 space-y-1.5 overflow-y-auto p-3.5">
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
                              "flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all",
                              isActive
                                ? "bg-gradient-to-r from-[#F97316] to-[#C45600] text-white shadow-[0_6px_18px_rgba(249,115,22,0.3)]"
                                : "text-[#94A3B8] hover:bg-[#161923] hover:text-[#F8FAFC]"
                            )}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </nav>

                    <div className="border-t border-[#262B3D] p-4">
                      <div className="mb-3">
                        <p className="truncate text-sm font-semibold text-[#F8FAFC]">
                          {staff.full_name}
                        </p>
                        <p className="truncate text-xs text-[#94A3B8]">
                          {staff.email}
                        </p>
                      </div>
                      <form action={logoutAction}>
                        <Button
                          type="submit"
                          variant="ghost"
                          className="h-11 w-full justify-start gap-2.5 rounded-xl border border-[#262B3D] bg-[#161923] text-[#94A3B8] hover:bg-[#E11D48]/10 hover:text-[#F8FAFC]"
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
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-7 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#262B3D] bg-[#08090E]/95 backdrop-blur-xl lg:hidden print:hidden"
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
                "relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition-colors",
                isActive ? "text-[#F97316]" : "text-[#94A3B8]"
              )}
            >
              {isActive ? (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-7 rounded-full bg-[#F97316]"
                />
              ) : null}
              <Icon className="h-5 w-5" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold text-[#94A3B8]"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
