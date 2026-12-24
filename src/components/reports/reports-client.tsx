"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import {
  Banknote,
  Download,
  IndianRupee,
  QrCode,
  RefreshCw,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/dashboard/stat-card";
import type { OwnerReportsData } from "@/lib/reports/queries";
import { formatDisplayDate, formatINR } from "@/lib/utils/format";

export function ReportsClient({ data }: { data: OwnerReportsData }) {
  const router = useRouter();
  const [fromDate, setFromDate] = useState(data.fromDate);
  const [toDate, setToDate] = useState(data.toDate);
  const { summary, planStats, transactions } = data;

  function applyRange(from: string, to: string) {
    setFromDate(from);
    setToDate(to);
    router.push(`/reports?from=${from}&to=${to}`);
  }

  function setPreset(preset: "current" | "previous") {
    const base = preset === "current" ? new Date() : subMonths(new Date(), 1);
    applyRange(
      format(startOfMonth(base), "yyyy-MM-dd"),
      format(endOfMonth(base), "yyyy-MM-dd")
    );
  }

  function exportCsv() {
    const headers = [
      "Bill Number",
      "Date",
      "Member",
      "Plan",
      "Method",
      "Amount (INR)",
      "Collected By",
    ];
    const rows = transactions.map((t) => [
      t.billNumber,
      t.date,
      `"${t.memberName.replace(/"/g, '""')}"`,
      `"${t.planName.replace(/"/g, '""')}"`,
      t.method.toUpperCase(),
      t.amount,
      `"${t.collectedBy.replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `mc-fit-report-${data.fromDate}-to-${data.toDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Financial &amp; <span className="text-[#F97316]">Membership Reports</span>
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Owner-only revenue breakdown, renewals, and plan statistics
          </p>
        </div>

        <Button
          variant="outline"
          onClick={exportCsv}
          disabled={transactions.length === 0}
          className="h-10 rounded-full border-[#262B3D] bg-[#161923] px-4 font-semibold text-[#F8FAFC] hover:border-[#F97316]/50 hover:bg-[#1E2331]"
        >
          <Download className="mr-1.5 h-4 w-4 text-[#F97316]" />
          Export CSV
        </Button>
      </div>

      {/* Date Filters */}
      <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPreset("current")}
            >
              Current Month
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPreset("previous")}
            >
              Previous Month
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full sm:w-auto"
            />
            <span className="hidden text-xs text-[#94A3B8] sm:inline">to</span>
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full sm:w-auto"
            />
            <Button
              size="sm"
              onClick={() => applyRange(fromDate, toDate)}
              className="h-10 bg-[#F97316] text-white hover:bg-[#EA580C] sm:h-9"
            >
              Apply
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Financial & Operational KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Collection"
          value={formatINR(summary.totalCollection)}
          subtitle={
            summary.adjustmentsTotal !== 0
              ? `Includes ${formatINR(summary.adjustmentsTotal)} adjustments`
              : "Net collected in range"
          }
          icon={IndianRupee}
          tone="orange"
        />
        <StatCard
          title="Cash Collection"
          value={formatINR(summary.cashCollection)}
          icon={Banknote}
        />
        <StatCard
          title="UPI / GPay Collection"
          value={formatINR(summary.upiCollection)}
          icon={QrCode}
          tone="success"
        />
        <StatCard
          title="Total Outstanding"
          value={formatINR(summary.outstandingAmount)}
          subtitle={`${summary.outstandingCount} membership(s) pending`}
          icon={Wallet}
          tone="danger"
        />
        <StatCard
          title="New Registrations"
          value={summary.newRegistrations}
          icon={UserPlus}
        />
        <StatCard
          title="Membership Renewals"
          value={summary.renewals}
          icon={RefreshCw}
          tone="orange"
        />
        <StatCard
          title="Active Memberships"
          value={summary.activeMemberships}
          icon={Users}
          tone="success"
        />
        <StatCard
          title="Expired Memberships"
          value={summary.expiredMemberships}
          icon={Users}
          tone="danger"
        />
      </div>

      {/* Plan Breakdown + Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-bold">
              Plan Statistics (In Range)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {planStats.length === 0 ? (
              <p className="text-sm text-[#94A3B8]">
                No memberships created in this date range.
              </p>
            ) : (
              <div className="divide-y divide-[#262B3D]">
                {planStats.map((ps) => (
                  <div
                    key={ps.planName}
                    className="flex items-center justify-between py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-[#F8FAFC]">
                        {ps.planName}
                      </p>
                      <p className="text-xs text-[#94A3B8]">
                        {ps.count} registration(s)
                      </p>
                    </div>
                    <p className="font-bold tabular-nums text-[#F97316]">
                      {formatINR(ps.revenue)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base font-bold">
              Transactions ({transactions.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {transactions.length === 0 ? (
              <p className="px-6 pb-6 text-sm text-[#94A3B8]">
                No payments recorded in this date range.
              </p>
            ) : (
              <>
                <div className="divide-y divide-[#262B3D] md:hidden">
                  {transactions.map((t) => (
                    <div key={t.id} className="space-y-1.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs font-bold text-[#F8FAFC]">
                            {t.billNumber}
                          </p>
                          <p className="font-semibold text-[#F8FAFC]">
                            {t.memberName}
                          </p>
                          <p className="text-xs text-[#94A3B8]">
                            {t.planName} · {formatDisplayDate(t.date)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold tabular-nums text-[#10B981]">
                            {formatINR(t.amount)}
                          </p>
                          <Badge variant="secondary" className="mt-1 uppercase">
                            {t.method}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#262B3D] bg-[#161923]/60 text-xs uppercase text-[#94A3B8]">
                      <th className="px-5 py-3 font-semibold">Bill #</th>
                      <th className="px-5 py-3 font-semibold">Member</th>
                      <th className="px-5 py-3 font-semibold">Date</th>
                      <th className="px-5 py-3 font-semibold">Method</th>
                      <th className="px-5 py-3 text-right font-semibold">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#262B3D]">
                    {transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="px-5 py-3 font-mono text-xs font-semibold">
                          {t.billNumber}
                        </td>
                        <td className="px-5 py-3">
                          <p className="font-medium">{t.memberName}</p>
                          <p className="text-xs text-[#94A3B8]">
                            {t.planName} · {t.collectedBy}
                          </p>
                        </td>
                        <td className="px-5 py-3 text-xs text-[#94A3B8]">
                          {formatDisplayDate(t.date)}
                        </td>
                        <td className="px-5 py-3">
                          <Badge variant="secondary" className="uppercase">
                            {t.method}
                          </Badge>
                        </td>
                        <td className="px-5 py-3 text-right font-bold tabular-nums text-[#10B981]">
                          {formatINR(t.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
