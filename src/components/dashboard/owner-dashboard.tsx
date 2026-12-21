import Link from "next/link";
import {
  Bell,
  Clock,
  CreditCard,
  EventBusyIcon,
  RefreshCw,
  TrendingUp,
  UserPlus,
  Users,
  Verified,
  Wallet,
} from "@/components/dashboard/owner-icons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CollectionChart } from "@/components/dashboard/collection-chart";
import { ExpiryAlertsCard } from "@/components/dashboard/expiry-alerts-card";
import { EmptyState } from "@/components/shared/empty-state";
import type { OwnerDashboardData } from "@/lib/dashboard/queries";
import { formatDisplayDate, formatINR } from "@/lib/utils/format";

export function OwnerDashboard({ data }: { data: OwnerDashboardData }) {
  const {
    stats,
    expiryAlerts,
    recentRegistrations,
    recentPayments,
    monthlyCollections,
  } = data;

  const currentMonth = monthlyCollections[monthlyCollections.length - 1];
  const monthLabel = currentMonth?.label ?? "This Month";
  const monthCash = currentMonth?.cash ?? 0;
  const monthUpi = currentMonth?.upi ?? 0;
  const monthTotalForSplit = monthCash + monthUpi;
  const cashPct =
    monthTotalForSplit > 0 ? Math.round((monthCash / monthTotalForSplit) * 100) : 0;
  const upiPct = monthTotalForSplit > 0 ? 100 - cashPct : 0;

  return (
    <div className="space-y-6">
      {/* Page Header + Quick Actions */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#F7F7FA] sm:text-3xl">
              Owner <span className="text-[#FF6A00]">Dashboard</span>
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-[#20C997]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#20C997]" />
              Live Studio
            </span>
          </div>
          <p className="mt-1 text-sm text-[#A5A5B2]">
            Complete gym operations, collections, and membership overview
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Link href="/members?action=new">
            <Button className="h-11 w-full bg-[#FF6A00] text-white shadow-sm hover:bg-[#C65200] sm:h-9 sm:w-auto">
              <UserPlus className="mr-1.5 h-4 w-4" />
              Add Member
            </Button>
          </Link>
          <Link href="/payments?action=collect">
            <Button
              variant="outline"
              className="h-11 w-full border-[#E5E5E5] bg-white text-[#111111] hover:bg-neutral-100 sm:h-9 sm:w-auto"
            >
              <CreditCard className="mr-1.5 h-4 w-4 text-neutral-600" />
              Collect Payment
            </Button>
          </Link>
          <Link href="/memberships?action=renew">
            <Button
              variant="outline"
              className="h-11 w-full border-[#E5E5E5] bg-white text-[#111111] hover:bg-neutral-100 sm:h-9 sm:w-auto"
            >
              <RefreshCw className="mr-1.5 h-4 w-4 text-neutral-600" />
              Renew
            </Button>
          </Link>
          <Link href="/reminders">
            <Button
              variant="outline"
              className="h-11 w-full border-[#E5E5E5] bg-white text-[#111111] hover:bg-neutral-100 sm:h-9 sm:w-auto"
            >
              <Bell className="mr-1.5 h-4 w-4 text-neutral-600" />
              Send Reminder
            </Button>
          </Link>
        </div>
      </div>

      {/* Bento Hero Row: Obsidian Revenue Anchor + 2x3 Metric Grid */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Obsidian Hero Revenue Card */}
        <Link href="/reports" className="block lg:col-span-5">
          <article className="flex h-full flex-col justify-between gap-4 rounded-xl border border-[#FF6A00]/30 bg-[#111117]/90 p-6 text-[#F7F7FA] shadow-lg backdrop-blur-md transition hover:border-[#FF6A00]/60">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#8E8E9B]">
                  Collection This Month
                </p>
                <p className="mt-1.5 text-3xl font-bold tabular-nums tracking-tight text-[#F7F7FA] sm:text-4xl">
                  {formatINR(stats.totalCollectionThisMonth)}
                </p>
              </div>
              <span className="inline-flex items-center rounded-full border border-white/10 bg-[#20202A] px-3 py-1 text-xs font-semibold text-[#FF6A00]">
                {monthLabel}
              </span>
            </div>

            {/* Cash vs UPI Split Bar */}
            <div className="space-y-2">
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#20202A]">
                <div
                  className="h-full bg-[#F7F7FA] transition-all duration-500"
                  style={{ width: `${monthTotalForSplit > 0 ? cashPct : 50}%` }}
                  title={`Cash ${formatINR(monthCash)}`}
                />
                <div
                  className="h-full bg-[#FF6A00] transition-all duration-500"
                  style={{ width: `${monthTotalForSplit > 0 ? upiPct : 50}%` }}
                  title={`UPI / GPay ${formatINR(monthUpi)}`}
                />
              </div>
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[#F7F7FA]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F7F7FA]" />
                  Cash: {formatINR(monthCash)} ({cashPct}%)
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#FF6A00]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FF6A00]" />
                  UPI / GPay: {formatINR(monthUpi)} ({upiPct}%)
                </span>
              </div>
            </div>

            <footer className="flex items-center justify-between border-t border-[#20202A] pt-4 text-xs">
              <span className="tabular-nums text-[#8E8E9B]">
                {stats.pendingPaymentsCount} pending ·{" "}
                {formatINR(stats.totalOutstandingAmount)} outstanding
              </span>
              <span className="font-semibold text-[#FF6A00]">
                View Reports →
              </span>
            </footer>
          </article>
        </Link>

        {/* 2x3 Clean Typographic Metric Grid */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:col-span-7">
          <Link href="/members" className="block">
            <Card className="flex h-full flex-col justify-between border-[#E5E5E5] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#FF6A00]/50 hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Total Members
                </span>
                <Users className="h-4 w-4 text-neutral-400" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-[#111111]">
                {stats.totalMembers}
              </p>
              <span className="mt-1 text-xs text-neutral-500">
                All registered
              </span>
            </Card>
          </Link>

          <Link href="/memberships?status=active" className="block">
            <Card className="flex h-full flex-col justify-between border-[#E5E5E5] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#FF6A00]/50 hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Active Members
                </span>
                <Verified className="h-4 w-4 text-[#16A34A]" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-[#16A34A]">
                {stats.activeMembers}
              </p>
              <span className="mt-1 text-xs text-[#16A34A]">
                {stats.totalMembers > 0
                  ? `${Math.round((stats.activeMembers / stats.totalMembers) * 100)}% active`
                  : "Active plans"}
              </span>
            </Card>
          </Link>

          <Link href="/members" className="block">
            <Card className="flex h-full flex-col justify-between border-[#E5E5E5] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#FF6A00]/50 hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  New This Month
                </span>
                <TrendingUp className="h-4 w-4 text-[#FF6A00]" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-[#FF6A00]">
                {stats.newMembersThisMonth}
              </p>
              <span className="mt-1 text-xs text-neutral-500">
                Joined {monthLabel}
              </span>
            </Card>
          </Link>

          <Link href="/memberships?status=expiring_soon" className="block">
            <Card className="flex h-full flex-col justify-between border-[#E5E5E5] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#FF6A00]/50 hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Expiring Soon
                </span>
                <Clock className="h-4 w-4 text-[#F59E0B]" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-[#111111]">
                {stats.expiringMemberships}
              </p>
              <span className="mt-1 text-xs text-neutral-500">Next 7 days</span>
            </Card>
          </Link>

          <Link href="/memberships?status=expired" className="block">
            <Card className="flex h-full flex-col justify-between border-[#E5E5E5] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#FF6A00]/50 hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Expired Plans
                </span>
                <EventBusyIcon className="h-4 w-4 text-[#DC2626]" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-[#111111]">
                {stats.expiredMemberships}
              </p>
              <span className="mt-1 text-xs text-neutral-500">
                Needs renewal
              </span>
            </Card>
          </Link>

          <Link href="/payments?filter=pending" className="block">
            <Card className="flex h-full flex-col justify-between border-[#E5E5E5] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#FF6A00]/50 hover:shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Total Outstanding
                </span>
                <Wallet className="h-4 w-4 text-[#DC2626]" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-[#111111]">
                {formatINR(stats.totalOutstandingAmount)}
              </p>
              <span className="mt-1 text-xs text-neutral-500">
                {stats.pendingPaymentsCount} pending balances
              </span>
            </Card>
          </Link>
        </div>
      </section>

      {/* Analytics + Expiry Alerts Row */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <CollectionChart data={monthlyCollections} />
        </div>
        <div className="lg:col-span-5">
          <ExpiryAlertsCard alerts={expiryAlerts} />
        </div>
      </section>

      {/* Recent Registrations + Recent Payments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="border-[#E5E5E5] bg-white shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-bold text-[#111111]">
              Recent Registrations
            </CardTitle>
            <Link
              href="/members"
              className="text-xs font-semibold text-[#FF6A00] hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {recentRegistrations.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No members yet"
                description="Add your first gym member to see recent registrations here."
              />
            ) : (
              <div className="divide-y divide-[#E5E5E5]">
                {recentRegistrations.map((m) => (
                  <Link
                    key={m.memberId}
                    href={`/members/${m.memberId}`}
                    className="flex items-center justify-between py-3 hover:bg-neutral-50/70"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#111111]">
                        {m.fullName}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {m.phone} · Joined {formatDisplayDate(m.joiningDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-medium text-neutral-700">
                        {m.planName ?? "No plan"}
                      </p>
                      <Badge
                        variant="outline"
                        className="mt-1 text-[10px] capitalize"
                      >
                        {m.membershipStatus?.replace("_", " ") ?? "pending"}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-[#E5E5E5] bg-white shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-bold text-[#111111]">
              Recent Payment Activity
            </CardTitle>
            <Link
              href="/payments"
              className="text-xs font-semibold text-[#FF6A00] hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {recentPayments.length === 0 ? (
              <EmptyState
                icon={CreditCard}
                title="No payments recorded"
                description="Collected cash and UPI payments will appear here."
              />
            ) : (
              <div className="divide-y divide-[#E5E5E5]">
                {recentPayments.map((p) => (
                  <div
                    key={p.paymentId}
                    className="flex items-center justify-between py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#111111]">
                        {p.memberName}{" "}
                        <span className="font-mono text-xs text-neutral-500">
                          ({p.billNumber})
                        </span>
                      </p>
                      <p className="text-xs text-neutral-500">
                        {formatDisplayDate(p.paymentDate)} · Collected by{" "}
                        {p.collectedByName}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold tabular-nums text-[#16A34A]">
                        {formatINR(p.amount)}
                      </p>
                      <Badge
                        variant="secondary"
                        className="mt-0.5 text-[10px] uppercase"
                      >
                        {p.paymentMethod}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
