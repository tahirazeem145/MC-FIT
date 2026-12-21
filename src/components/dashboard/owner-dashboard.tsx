import Link from "next/link";
import {
  AlertCircle,
  Bell,
  Clock,
  CreditCard,
  IndianRupee,
  RefreshCw,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/dashboard/stat-card";
import { CollectionChart } from "@/components/dashboard/collection-chart";
import { ExpiryAlertsCard } from "@/components/dashboard/expiry-alerts-card";
import { EmptyState } from "@/components/shared/empty-state";
import type { OwnerDashboardData } from "@/lib/dashboard/queries";
import { formatDisplayDate, formatINR } from "@/lib/utils/format";

export function OwnerDashboard({ data }: { data: OwnerDashboardData }) {
  const { stats, expiryAlerts, recentRegistrations, recentPayments, monthlyCollections } =
    data;

  return (
    <div className="space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
            Owner Dashboard
          </h1>
          <p className="text-sm text-neutral-500">
            Complete gym operations, collections, and membership overview
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Link href="/members?action=new">
            <Button className="h-11 w-full bg-[#FF6B00] text-white hover:bg-[#e05e00] sm:h-9 sm:w-auto">
              <UserPlus className="mr-1.5 h-4 w-4" />
              Add Member
            </Button>
          </Link>
          <Link href="/payments?action=collect">
            <Button variant="outline" className="h-11 w-full border-[#111111] text-[#111111] sm:h-9 sm:w-auto">
              <CreditCard className="mr-1.5 h-4 w-4" />
              Collect Payment
            </Button>
          </Link>
          <Link href="/memberships?action=renew">
            <Button variant="outline" className="h-11 w-full sm:h-9 sm:w-auto">
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Renew
            </Button>
          </Link>
          <Link href="/reminders">
            <Button variant="outline" className="h-11 w-full sm:h-9 sm:w-auto">
              <Bell className="mr-1.5 h-4 w-4" />
              Send Reminder
            </Button>
          </Link>
        </div>
      </div>

      {/* 8 Owner KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Members"
          value={stats.totalMembers}
          icon={Users}
          href="/members"
        />
        <StatCard
          title="Active Members"
          value={stats.activeMembers}
          icon={UserCheck}
          tone="success"
          href="/memberships?status=active"
        />
        <StatCard
          title="New This Month"
          value={stats.newMembersThisMonth}
          icon={UserPlus}
          tone="orange"
          href="/members"
        />
        <StatCard
          title="Expiring Soon"
          value={stats.expiringMemberships}
          icon={Clock}
          tone="warning"
          href="/memberships?status=expiring_soon"
        />
        <StatCard
          title="Expired Memberships"
          value={stats.expiredMemberships}
          icon={AlertCircle}
          tone="danger"
          href="/memberships?status=expired"
        />
        <StatCard
          title="Pending Payments"
          value={stats.pendingPaymentsCount}
          subtitle="Memberships with balance"
          icon={CreditCard}
          tone="warning"
          href="/payments?filter=pending"
        />
        <StatCard
          title="Total Outstanding"
          value={formatINR(stats.totalOutstandingAmount)}
          icon={Wallet}
          tone="danger"
          href="/payments?filter=pending"
        />
        <StatCard
          title="Collection This Month"
          value={formatINR(stats.totalCollectionThisMonth)}
          icon={IndianRupee}
          tone="orange"
          href="/reports"
        />
      </div>

      {/* Chart + Quick Links */}
      <CollectionChart data={monthlyCollections} />

      {/* Membership Expiry Alerts */}
      <ExpiryAlertsCard alerts={expiryAlerts} />

      {/* Recent Registrations + Recent Payments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="border-[#E5E5E5] bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-bold text-[#111111]">
              Recent Registrations
            </CardTitle>
            <Link
              href="/members"
              className="text-xs font-semibold text-[#FF6B00] hover:underline"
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
                      <Badge variant="outline" className="mt-1 text-[10px] capitalize">
                        {m.membershipStatus?.replace("_", " ") ?? "pending"}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-[#E5E5E5] bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-bold text-[#111111]">
              Recent Payment Activity
            </CardTitle>
            <Link
              href="/payments"
              className="text-xs font-semibold text-[#FF6B00] hover:underline"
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
                      <p className="text-sm font-bold text-[#16A34A]">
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
