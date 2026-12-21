import Link from "next/link";
import {
  AlertCircle,
  Bell,
  Clock,
  CreditCard,
  RefreshCw,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/dashboard/stat-card";
import { ExpiryAlertsCard } from "@/components/dashboard/expiry-alerts-card";
import { EmptyState } from "@/components/shared/empty-state";
import type { TrainerDashboardData } from "@/lib/dashboard/queries";
import { formatDisplayDate, formatINR } from "@/lib/utils/format";

export function TrainerDashboard({
  trainerName,
  data,
}: {
  trainerName: string;
  data: TrainerDashboardData;
}) {
  const { stats, expiryAlerts, recentRegistrations, myRecentPayments } = data;

  return (
    <div className="space-y-6">
      {/* Operational Header + Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Trainer Desk — <span className="text-[#F97316]">{trainerName}</span>
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Daily gym operations, member renewals, and front-desk collections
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

      {/* 6 Operational KPIs (No gym-wide revenue or total outstanding ₹) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Members Accessible"
          value={stats.accessibleMembers}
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
          title="New Registrations"
          value={stats.newRegistrationsThisMonth}
          subtitle="Joined this month"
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
          title="Pending Member Balances"
          value={stats.pendingIndividualPaymentsCount}
          subtitle="Memberships with due balance"
          icon={CreditCard}
          tone="warning"
          href="/payments?filter=pending"
        />
      </div>

      {/* Membership Expiry Alerts */}
      <ExpiryAlertsCard alerts={expiryAlerts} />

      {/* Recent Registrations + Payments Collected by This Trainer */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="border-[#262B3D] bg-[#11131C]/95">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base font-bold text-[#F8FAFC]">
              Recent Member Registrations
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
                description="New gym members will appear here."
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
              Your Recent Collections
            </CardTitle>
            <Link
              href="/payments"
              className="text-xs font-semibold text-[#F97316] hover:underline"
            >
              Collect payment
            </Link>
          </CardHeader>
          <CardContent>
            {myRecentPayments.length === 0 ? (
              <EmptyState
                icon={CreditCard}
                title="No collections recorded yet"
                description="Individual payments you collect will appear here."
              />
            ) : (
              <div className="divide-y divide-[#262B3D]">
                {myRecentPayments.map((p) => (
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
                        {formatDisplayDate(p.paymentDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-[#10B981]">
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
    </div>
  );
}
