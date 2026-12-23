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
    whatsappAutomation,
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
            <h1 className="text-2xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-3xl">
              Owner <span className="text-[#F97316]">Dashboard</span>
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/15 px-3 py-0.5 text-xs font-semibold text-[#10B981]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              Live Studio
            </span>
          </div>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Complete gym operations, collections, and membership overview
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Link href="/members?action=new">
            <Button className="h-10 w-full rounded-full bg-[#F97316] px-4 font-semibold text-white shadow-[0_4px_14px_rgba(249,115,22,0.35)] hover:bg-[#EA580C] sm:w-auto">
              <UserPlus className="mr-1.5 h-4 w-4" />
              Add Member
            </Button>
          </Link>
          <Link href="/payments?action=collect">
            <Button
              variant="outline"
              className="h-10 w-full rounded-full border-[#262B3D] bg-[#161923] px-4 font-semibold text-[#F8FAFC] hover:border-[#F97316]/50 hover:bg-[#1E2331] sm:w-auto"
            >
              <CreditCard className="mr-1.5 h-4 w-4 text-[#F97316]" />
              Collect Payment
            </Button>
          </Link>
          <Link href="/memberships?action=renew">
            <Button
              variant="outline"
              className="h-10 w-full rounded-full border-[#262B3D] bg-[#161923] px-4 font-semibold text-[#F8FAFC] hover:border-[#F97316]/50 hover:bg-[#1E2331] sm:w-auto"
            >
              <RefreshCw className="mr-1.5 h-4 w-4 text-[#8B5CF6]" />
              Renew
            </Button>
          </Link>
          <Link href="/reminders">
            <Button
              variant="outline"
              className="h-10 w-full rounded-full border-[#262B3D] bg-[#161923] px-4 font-semibold text-[#F8FAFC] hover:border-[#F97316]/50 hover:bg-[#1E2331] sm:w-auto"
            >
              <Bell className="mr-1.5 h-4 w-4 text-[#10B981]" />
              Send Reminder
            </Button>
          </Link>
        </div>
      </div>

      {/* Bento Hero Row: Obsidian Revenue Anchor + 3x2 Pastel KPI Grid */}
      <section className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        {/* Obsidian Hero Revenue Card */}
        <Link href="/reports" className="block lg:col-span-5">
          <article className="glass-card glass-card-hover relative flex h-full flex-col justify-between gap-5 overflow-hidden rounded-2xl p-6 text-[#F8FAFC] hover:border-[#F97316]/60">
            <div className="pointer-events-none absolute -top-16 -right-16 h-44 w-44 rounded-full bg-[#F97316]/12 blur-2xl" />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
                  Collection This Month
                </p>
                <p className="mt-2 text-3xl font-extrabold tabular-nums tracking-tight text-[#F8FAFC] sm:text-4xl">
                  {formatINR(stats.totalCollectionThisMonth)}
                </p>
              </div>
              <span className="inline-flex items-center rounded-full border border-[#F97316]/30 bg-[#F97316]/15 px-3 py-1 text-xs font-bold text-[#F97316]">
                {monthLabel}
              </span>
            </div>

            {/* Cash vs UPI Split Bar */}
            <div className="relative space-y-2.5">
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#08090E] p-0.5 ring-1 ring-[#262B3D]">
                <div
                  className="h-full rounded-l-full bg-[#8B5CF6] transition-all duration-500"
                  style={{ width: `${monthTotalForSplit > 0 ? cashPct : 50}%` }}
                  title={`Cash ${formatINR(monthCash)}`}
                />
                <div
                  className="h-full rounded-r-full bg-[#F97316] transition-all duration-500"
                  style={{ width: `${monthTotalForSplit > 0 ? upiPct : 50}%` }}
                  title={`UPI / GPay ${formatINR(monthUpi)}`}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#E0E7FF]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#8B5CF6]" />
                  Cash: {formatINR(monthCash)} ({cashPct}%)
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium text-[#FFEDD5]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F97316]" />
                  UPI / GPay: {formatINR(monthUpi)} ({upiPct}%)
                </span>
              </div>
            </div>

            <footer className="relative flex items-center justify-between border-t border-[#262B3D] pt-4 text-xs">
              <span className="tabular-nums text-[#94A3B8]">
                {stats.pendingPaymentsCount} pending ·{" "}
                {formatINR(stats.totalOutstandingAmount)} outstanding
              </span>
              <span className="font-bold text-[#F97316]">
                View Reports →
              </span>
            </footer>
          </article>
        </Link>

        {/* 3x2 Frosted Glass Pastel KPI Grid */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:col-span-7">
          <Link href="/members" className="block">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-white/40 bg-[#E0E7FF]/88 p-5 text-[#1E1B4B] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_10px_28px_rgba(0,0,0,0.35)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-[#E0E7FF]/95">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E1B4B]/70">
                  Total Members
                </span>
                <Users className="h-4 w-4 text-[#1E1B4B]/70" />
              </div>
              <p className="mt-3 text-3xl font-extrabold tabular-nums">
                {stats.totalMembers}
              </p>
              <span className="mt-1 text-xs font-medium text-[#1E1B4B]/70">
                All registered
              </span>
            </div>
          </Link>

          <Link href="/memberships?status=active" className="block">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-white/40 bg-[#D1FAE5]/88 p-5 text-[#064E3B] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_10px_28px_rgba(0,0,0,0.35)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-[#D1FAE5]/95">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#064E3B]/75">
                  Active Members
                </span>
                <Verified className="h-4 w-4 text-[#064E3B]/75" />
              </div>
              <p className="mt-3 text-3xl font-extrabold tabular-nums">
                {stats.activeMembers}
              </p>
              <span className="mt-1 text-xs font-medium text-[#064E3B]/75">
                {stats.totalMembers > 0
                  ? `${Math.round((stats.activeMembers / stats.totalMembers) * 100)}% active`
                  : "Active plans"}
              </span>
            </div>
          </Link>

          <Link href="/members" className="block">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-white/40 bg-[#FFEDD5]/88 p-5 text-[#431407] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_10px_28px_rgba(0,0,0,0.35)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-[#FFEDD5]/95">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#431407]/75">
                  New This Month
                </span>
                <TrendingUp className="h-4 w-4 text-[#C45600]" />
              </div>
              <p className="mt-3 text-3xl font-extrabold tabular-nums text-[#C45600]">
                {stats.newMembersThisMonth}
              </p>
              <span className="mt-1 text-xs font-medium text-[#431407]/75">
                Joined {monthLabel}
              </span>
            </div>
          </Link>

          <Link href="/memberships?status=expiring_soon" className="block">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-white/40 bg-[#FFEDD5]/88 p-5 text-[#431407] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_10px_28px_rgba(0,0,0,0.35)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-[#FFEDD5]/95">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#431407]/75">
                  Expiring Soon
                </span>
                <Clock className="h-4 w-4 text-[#C45600]" />
              </div>
              <p className="mt-3 text-3xl font-extrabold tabular-nums">
                {stats.expiringMemberships}
              </p>
              <span className="mt-1 text-xs font-medium text-[#431407]/75">
                Next 7 days
              </span>
            </div>
          </Link>

          <Link href="/memberships?status=expired" className="block">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-white/40 bg-[#FFE4E6]/88 p-5 text-[#4C0519] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_10px_28px_rgba(0,0,0,0.35)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-[#FFE4E6]/95">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#4C0519]/75">
                  Expired Plans
                </span>
                <EventBusyIcon className="h-4 w-4 text-[#E11D48]" />
              </div>
              <p className="mt-3 text-3xl font-extrabold tabular-nums">
                {stats.expiredMemberships}
              </p>
              <span className="mt-1 text-xs font-medium text-[#4C0519]/75">
                Needs renewal
              </span>
            </div>
          </Link>

          <Link href="/payments?filter=pending" className="block">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-white/40 bg-[#E0E7FF]/88 p-5 text-[#1E1B4B] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_10px_28px_rgba(0,0,0,0.35)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-[#E0E7FF]/95">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E1B4B]/75">
                  Total Outstanding
                </span>
                <Wallet className="h-4 w-4 text-[#E11D48]" />
              </div>
              <p className="mt-3 text-2xl font-extrabold tabular-nums sm:text-3xl">
                {formatINR(stats.totalOutstandingAmount)}
              </p>
              <span className="mt-1 text-xs font-medium text-[#1E1B4B]/75">
                {stats.pendingPaymentsCount} pending balances
              </span>
            </div>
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
        <Card className="border-[#262B3D] bg-[#11131C]/95">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-bold text-[#F8FAFC]">
              Recent Registrations
            </CardTitle>
            <Link
              href="/members"
              className="text-xs font-semibold text-[#F97316] hover:underline"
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
              <div className="divide-y divide-[#262B3D]">
                {recentRegistrations.map((m) => (
                  <Link
                    key={m.memberId}
                    href={`/members/${m.memberId}`}
                    className="flex items-center justify-between rounded-lg px-2 py-3 transition hover:bg-[#161923]"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#F8FAFC]">
                        {m.fullName}
                      </p>
                      <p className="text-xs text-[#94A3B8]">
                        {m.phone} · Joined {formatDisplayDate(m.joiningDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-medium text-[#E0E7FF]">
                        {m.planName ?? "No plan"}
                      </p>
                      <Badge
                        variant="outline"
                        className="mt-1 border-[#262B3D] bg-[#161923] text-[10px] capitalize text-[#94A3B8]"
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

        <Card className="border-[#262B3D] bg-[#11131C]/95">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-bold text-[#F8FAFC]">
              Recent Payment Activity
            </CardTitle>
            <Link
              href="/payments"
              className="text-xs font-semibold text-[#F97316] hover:underline"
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
              <div className="divide-y divide-[#262B3D]">
                {recentPayments.map((p) => (
                  <div
                    key={p.paymentId}
                    className="flex items-center justify-between px-2 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#F8FAFC]">
                        {p.memberName}{" "}
                        <span className="font-mono text-xs text-[#94A3B8]">
                          ({p.billNumber})
                        </span>
                      </p>
                      <p className="text-xs text-[#94A3B8]">
                        {formatDisplayDate(p.paymentDate)} · Collected by{" "}
                        {p.collectedByName}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold tabular-nums text-[#10B981]">
                        {formatINR(p.amount)}
                      </p>
                      <Badge
                        variant="secondary"
                        className="mt-0.5 border border-[#262B3D] bg-[#161923] text-[10px] uppercase text-[#94A3B8]"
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

      {/* Zero-Cost WhatsApp Automation Summary */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="text-base font-bold text-[#F8FAFC]">
              WhatsApp Automation (Zero API Cost)
            </CardTitle>
            <p className="text-xs text-[#94A3B8]">
              Staff-controlled click-to-chat receipts &amp; expiry reminders
            </p>
          </div>
          <Link href="/reminders">
            <Button
              size="sm"
              className="rounded-full bg-[#10B981] px-4 text-xs font-semibold text-white hover:bg-[#059669]"
            >
              Open WhatsApp Queue →
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Link
              href="/reminders"
              className="rounded-xl border border-[#262B3D] bg-[#161923] p-3.5 transition hover:border-[#F97316]/50"
            >
              <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
                Pending Reminders
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#F8FAFC]">
                {whatsappAutomation.pendingReminders}
              </p>
            </Link>
            <Link
              href="/reminders"
              className="rounded-xl border border-[#262B3D] bg-[#161923] p-3.5 transition hover:border-[#F97316]/50"
            >
              <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
                Expiring in 3 Days
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#F97316]">
                {whatsappAutomation.expiring3Days}
              </p>
            </Link>
            <Link
              href="/reminders"
              className="rounded-xl border border-[#262B3D] bg-[#161923] p-3.5 transition hover:border-[#F97316]/50"
            >
              <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
                Expiring Tomorrow
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#FCD34D]">
                {whatsappAutomation.expiringTomorrow}
              </p>
            </Link>
            <Link
              href="/reminders"
              className="rounded-xl border border-[#262B3D] bg-[#161923] p-3.5 transition hover:border-[#F97316]/50"
            >
              <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
                Expired
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#E11D48]">
                {whatsappAutomation.expiredCount}
              </p>
            </Link>
            <Link
              href="/reminders"
              className="rounded-xl border border-[#262B3D] bg-[#161923] p-3.5 transition hover:border-[#F97316]/50"
            >
              <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
                Receipts Awaiting
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#8B5CF6]">
                {whatsappAutomation.receiptsAwaitingSharing}
              </p>
            </Link>
            <Link
              href="/reminders"
              className="rounded-xl border border-[#262B3D] bg-[#161923] p-3.5 transition hover:border-[#F97316]/50"
            >
              <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
                Sent Manually
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#10B981]">
                {whatsappAutomation.sentManuallyCount}
              </p>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
