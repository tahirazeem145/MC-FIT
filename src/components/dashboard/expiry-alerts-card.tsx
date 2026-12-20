"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CreditCard,
  Eye,
  MessageCircle,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import type { ExpiryAlertItem } from "@/lib/dashboard/queries";
import { buildWhatsAppUrl, formatDisplayDate } from "@/lib/utils/format";
import { cn } from "@/lib/utils";

type AlertTab = "all" | "7d" | "3d" | "tomorrow" | "expired";

export function ExpiryAlertsCard({ alerts }: { alerts: ExpiryAlertItem[] }) {
  const [tab, setTab] = useState<AlertTab>("all");

  const filtered = alerts.filter((item) => {
    if (tab === "all") return true;
    if (tab === "expired") return item.daysRemaining < 0;
    if (tab === "tomorrow") return item.daysRemaining === 1 || item.daysRemaining === 0;
    if (tab === "3d") return item.daysRemaining >= 0 && item.daysRemaining <= 3;
    if (tab === "7d") return item.daysRemaining >= 0 && item.daysRemaining <= 7;
    return true;
  });

  const tabs: { id: AlertTab; label: string }[] = [
    { id: "all", label: `All (${alerts.length})` },
    {
      id: "7d",
      label: `7 Days (${alerts.filter((a) => a.daysRemaining >= 0 && a.daysRemaining <= 7).length})`,
    },
    {
      id: "3d",
      label: `3 Days (${alerts.filter((a) => a.daysRemaining >= 0 && a.daysRemaining <= 3).length})`,
    },
    {
      id: "tomorrow",
      label: `Today/1d (${alerts.filter((a) => a.daysRemaining === 0 || a.daysRemaining === 1).length})`,
    },
    {
      id: "expired",
      label: `Expired (${alerts.filter((a) => a.daysRemaining < 0).length})`,
    },
  ];

  return (
    <Card className="border-[#E5E5E5] bg-white">
      <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-bold text-[#111111]">
            Membership Expiry Alerts
          </CardTitle>
          <p className="text-xs text-neutral-500">
            Memberships expiring soon or already expired
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg bg-neutral-100 p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-semibold transition",
                tab === t.id
                  ? "bg-[#111111] text-white shadow-sm"
                  : "text-neutral-600 hover:text-neutral-900"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <EmptyState
            icon={AlertTriangle}
            title="No alerts in this category"
            description="All memberships in this filter are up to date."
          />
        ) : (
          <>
          {/* Mobile Card View */}
          <div className="divide-y divide-[#E5E5E5] md:hidden">
            {filtered.slice(0, 8).map((item) => {
              const isExpired = item.daysRemaining < 0;
              const waMessage = isExpired
                ? `Hi ${item.memberName}, your ${item.planName} membership at MC FIT TRICHY expired on ${formatDisplayDate(item.endDate)}. Please renew soon to continue your workouts!`
                : `Hi ${item.memberName}, reminder from MC FIT TRICHY: your ${item.planName} membership expires on ${formatDisplayDate(item.endDate)} (${item.daysRemaining === 0 ? "today" : `in ${item.daysRemaining} day(s)`}).`;

              return (
                <div key={item.membershipId} className="space-y-3 py-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#111111]">
                        {item.memberName}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {item.memberPhone} · {item.planName}
                      </p>
                      <p className="mt-0.5 text-xs text-neutral-600">
                        Ends {formatDisplayDate(item.endDate)} (
                        {isExpired
                          ? `${Math.abs(item.daysRemaining)}d overdue`
                          : item.daysRemaining === 0
                            ? "today"
                            : `${item.daysRemaining}d left`}
                        )
                      </p>
                    </div>
                    <Badge
                      className={cn(
                        "shrink-0 text-xs",
                        isExpired
                          ? "bg-red-100 text-[#DC2626] hover:bg-red-100"
                          : "bg-amber-100 text-amber-800 hover:bg-amber-100"
                      )}
                    >
                      {isExpired ? "Expired" : "Expiring Soon"}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Link href={`/memberships?renew=${item.memberId}`}>
                      <Button
                        variant="outline"
                        className="h-11 w-full text-xs font-semibold text-[#FF6B00]"
                      >
                        <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                        Renew
                      </Button>
                    </Link>
                    <Link href={`/payments?member=${item.memberId}`}>
                      <Button
                        variant="outline"
                        className="h-11 w-full text-xs font-semibold"
                      >
                        <CreditCard className="mr-1.5 h-3.5 w-3.5" />
                        Pay
                      </Button>
                    </Link>
                    <a
                      href={buildWhatsAppUrl(item.memberPhone, waMessage)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button
                        variant="outline"
                        className="h-11 w-full text-xs font-semibold text-[#16A34A]"
                      >
                        <MessageCircle className="mr-1.5 h-3.5 w-3.5" />
                        WhatsApp
                      </Button>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E5E5] text-xs uppercase text-neutral-500">
                  <th className="pb-2.5 pr-4 font-semibold">Member</th>
                  <th className="pb-2.5 pr-4 font-semibold">Plan</th>
                  <th className="pb-2.5 pr-4 font-semibold">Expiry Date</th>
                  <th className="pb-2.5 pr-4 font-semibold">Status</th>
                  <th className="pb-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {filtered.slice(0, 8).map((item) => {
                  const isExpired = item.daysRemaining < 0;
                  const waMessage = isExpired
                    ? `Hi ${item.memberName}, your ${item.planName} membership at MC FIT TRICHY expired on ${formatDisplayDate(item.endDate)}. Please renew soon to continue your workouts!`
                    : `Hi ${item.memberName}, reminder from MC FIT TRICHY: your ${item.planName} membership expires on ${formatDisplayDate(item.endDate)} (${item.daysRemaining === 0 ? "today" : `in ${item.daysRemaining} day(s)`}).`;

                  return (
                    <tr key={item.membershipId} className="hover:bg-neutral-50/70">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[#111111]">
                          {item.memberName}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {item.memberPhone}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-neutral-700">
                        {item.planName}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="text-neutral-800">
                          {formatDisplayDate(item.endDate)}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {isExpired
                            ? `${Math.abs(item.daysRemaining)}d overdue`
                            : item.daysRemaining === 0
                              ? "Expires today"
                              : `${item.daysRemaining}d left`}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge
                          className={cn(
                            "text-xs",
                            isExpired
                              ? "bg-red-100 text-[#DC2626] hover:bg-red-100"
                              : "bg-amber-100 text-amber-800 hover:bg-amber-100"
                          )}
                        >
                          {isExpired ? "Expired" : "Expiring Soon"}
                        </Badge>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link href={`/members/${item.memberId}`}>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="View Member"
                              aria-label="View Member"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </Link>
                          <Link
                            href={`/memberships?renew=${item.memberId}`}
                          >
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Renew Membership"
                              aria-label="Renew Membership"
                              className="text-[#FF6B00] hover:text-[#e05e00]"
                            >
                              <RefreshCw className="h-4 w-4" />
                            </Button>
                          </Link>
                          <Link
                            href={`/payments?member=${item.memberId}`}
                          >
                            <Button
                              variant="ghost"
                              size="icon"
                              title="View / Collect Payment"
                              aria-label="View Payment"
                            >
                              <CreditCard className="h-4 w-4" />
                            </Button>
                          </Link>
                          <a
                            href={buildWhatsAppUrl(item.memberPhone, waMessage)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Send WhatsApp Reminder"
                              aria-label="Send WhatsApp Reminder"
                              className="text-[#16A34A] hover:text-emerald-700"
                            >
                              <MessageCircle className="h-4 w-4" />
                            </Button>
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
