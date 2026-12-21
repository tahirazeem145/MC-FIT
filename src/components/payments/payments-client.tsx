"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CreditCard,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { CollectPaymentDialog } from "@/components/payments/collect-payment-dialog";
import { AdjustmentDialog } from "@/components/payments/adjustment-dialog";
import type {
  PaymentBillRow,
  PendingBalanceItem,
  UpiSettingsInfo,
} from "@/lib/payments/queries";
import { formatDisplayDate, formatINR } from "@/lib/utils/format";

interface PaymentsClientProps {
  pendingBalances: PendingBalanceItem[];
  payments: PaymentBillRow[];
  upiSettings: UpiSettingsInfo;
  isOwner: boolean;
}

export function PaymentsClient({
  pendingBalances,
  payments,
  upiSettings,
  isOwner,
}: PaymentsClientProps) {
  const searchParams = useSearchParams();
  const paramMembership = searchParams.get("membership") ?? "";
  const paramMember = searchParams.get("member") ?? "";
  const paramAction = searchParams.get("action") ?? "";
  const paramFilter = searchParams.get("filter") ?? "";

  const matchedByMember = paramMember
    ? pendingBalances.find((p) => p.member_id === paramMember)?.membership_id ??
      ""
    : "";

  const initialMembershipId = paramMembership || matchedByMember;
  const shouldOpenCollect = Boolean(
    initialMembershipId || paramAction === "collect"
  );

  const [search, setSearch] = useState("");
  const [collectOpen, setCollectOpen] = useState(shouldOpenCollect);
  const [selectedMembershipId, setSelectedMembershipId] =
    useState(initialMembershipId);
  const [adjustTarget, setAdjustTarget] = useState<PaymentBillRow | null>(null);

  const q = search.trim().toLowerCase();

  const filteredPending = pendingBalances.filter(
    (p) =>
      !q ||
      p.member_name.toLowerCase().includes(q) ||
      p.member_phone.includes(q) ||
      p.plan_name.toLowerCase().includes(q)
  );

  const filteredPayments = payments.filter(
    (p) =>
      !q ||
      p.member_name.toLowerCase().includes(q) ||
      p.member_phone.includes(q) ||
      p.bill_number.toLowerCase().includes(q)
  );

  function openCollectFor(membershipId = "") {
    setSelectedMembershipId(membershipId);
    setCollectOpen(true);
  }

  function renderPaymentStatus(status: PendingBalanceItem["payment_status"]) {
    if (status === "overdue") {
      return (
        <Badge className="bg-red-100 text-[#DC2626] hover:bg-red-100">
          Overdue
        </Badge>
      );
    }
    if (status === "partially_paid") {
      return (
        <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">
          Partially Paid
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="text-neutral-600">
        Pending
      </Badge>
    );
  }

  const defaultTab =
    paramFilter === "pending" || pendingBalances.length > 0
      ? "pending"
      : "bills";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F7F7FA] sm:text-3xl">
            Payments &amp; Bills
          </h1>
          <p className="text-sm text-[#A5A5B2]">
            Collect full or partial installments via Cash or UPI and generate
            unique bills
          </p>
        </div>

        <Button
          onClick={() => openCollectFor("")}
          disabled={pendingBalances.length === 0}
          className="bg-[#FF6B00] text-white hover:bg-[#e05e00]"
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Collect Payment
        </Button>
      </div>

      {/* Search Bar */}
      <Card className="border-[#E5E5E5] bg-white shadow-xs">
        <CardContent className="p-4">
          <div className="relative sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search member, phone, or bill #..."
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue={defaultTab}>
        <TabsList>
          <TabsTrigger value="pending">
            Pending Balances ({filteredPending.length})
          </TabsTrigger>
          <TabsTrigger value="bills">
            {isOwner ? "All Bills & Payments" : "Your Collected Bills"} (
            {filteredPayments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-4">
          {filteredPending.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No pending balances"
              description="All active memberships are fully paid."
            />
          ) : (
            <Card className="border-[#E5E5E5] bg-white shadow-xs">
              <CardContent className="p-0">
                {/* Mobile Card List */}
                <div className="divide-y divide-[#E5E5E5] md:hidden">
                  {filteredPending.map((item) => (
                    <div key={item.membership_id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/members/${item.member_id}`}
                            className="text-base font-semibold text-[#111111]"
                          >
                            {item.member_name}
                          </Link>
                          <p className="text-xs text-neutral-500">
                            {item.member_phone} · {item.plan_name}
                          </p>
                        </div>
                        {renderPaymentStatus(item.payment_status)}
                      </div>

                      <div className="flex items-center justify-between text-xs text-neutral-600">
                        <span>
                          Paid {formatINR(item.total_paid)} /{" "}
                          {formatINR(item.fee_amount)}
                        </span>
                        <span className="text-sm font-bold tabular-nums text-[#DC2626]">
                          Due {formatINR(item.outstanding_amount)}
                        </span>
                      </div>

                      <Button
                        onClick={() => openCollectFor(item.membership_id)}
                        className="h-11 w-full bg-[#FF6B00] text-sm font-semibold text-white hover:bg-[#e05e00]"
                      >
                        <CreditCard className="mr-2 h-4 w-4" />
                        Collect Payment
                      </Button>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E5E5E5] bg-neutral-50/60 text-xs uppercase text-neutral-500">
                        <th className="px-5 py-3.5 font-semibold">Member</th>
                        <th className="px-5 py-3.5 font-semibold">Plan</th>
                        <th className="px-5 py-3.5 font-semibold">
                          Fee / Paid
                        </th>
                        <th className="px-5 py-3.5 font-semibold">Balance</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                        <th className="px-5 py-3.5 text-right font-semibold">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5]">
                      {filteredPending.map((item) => (
                        <tr
                          key={item.membership_id}
                          className="hover:bg-neutral-50/70"
                        >
                          <td className="px-5 py-3.5">
                            <Link
                              href={`/members/${item.member_id}`}
                              className="font-semibold text-[#111111] hover:text-[#FF6B00]"
                            >
                              {item.member_name}
                            </Link>
                            <p className="text-xs text-neutral-500">
                              {item.member_phone}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-neutral-700">
                            {item.plan_name}
                            <p className="text-xs text-neutral-500">
                              {formatDisplayDate(item.start_date)} →{" "}
                              {formatDisplayDate(item.end_date)}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-xs tabular-nums text-neutral-700">
                            Fee: {formatINR(item.fee_amount)}
                            <br />
                            Paid: {formatINR(item.total_paid)}
                          </td>
                          <td className="px-5 py-3.5 font-bold tabular-nums text-[#DC2626]">
                            {formatINR(item.outstanding_amount)}
                          </td>
                          <td className="px-5 py-3.5">
                            {renderPaymentStatus(item.payment_status)}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Button
                              size="sm"
                              onClick={() =>
                                openCollectFor(item.membership_id)
                              }
                              className="bg-[#FF6B00] text-white hover:bg-[#e05e00]"
                            >
                              <CreditCard className="mr-1.5 h-3.5 w-3.5" />
                              Collect
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="bills" className="mt-4">
          {filteredPayments.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No bills recorded yet"
              description="Bills will appear here automatically after payments are collected."
            />
          ) : (
            <Card className="border-[#E5E5E5] bg-white shadow-xs">
              <CardContent className="p-0">
                {/* Mobile Card List */}
                <div className="divide-y divide-[#E5E5E5] md:hidden">
                  {filteredPayments.map((p) => (
                    <div key={p.payment_id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs font-bold text-[#111111]">
                            {p.bill_number}
                          </p>
                          <Link
                            href={`/members/${p.member_id}`}
                            className="text-base font-semibold text-[#111111]"
                          >
                            {p.member_name}
                          </Link>
                          <p className="text-xs text-neutral-500">
                            {p.plan_name} · {formatDisplayDate(p.payment_date)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-base font-bold tabular-nums text-[#16A34A]">
                            {formatINR(p.amount)}
                          </p>
                          <Badge variant="secondary" className="mt-1 uppercase">
                            {p.payment_method}
                          </Badge>
                        </div>
                      </div>

                      <div className="flex gap-2 pt-1">
                        {p.bill_id ? (
                          <Link
                            href={`/payments/bills/${p.bill_id}`}
                            className="flex-1"
                          >
                            <Button
                              variant="outline"
                              className="h-11 w-full text-xs font-semibold"
                            >
                              <Receipt className="mr-1.5 h-4 w-4" />
                              View Receipt
                            </Button>
                          </Link>
                        ) : null}
                        {isOwner ? (
                          <Button
                            variant="outline"
                            onClick={() => setAdjustTarget(p)}
                            className="h-11 px-4 text-xs text-[#DC2626]"
                          >
                            <RotateCcw className="mr-1.5 h-4 w-4" />
                            Adjust
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E5E5E5] bg-neutral-50/60 text-xs uppercase text-neutral-500">
                        <th className="px-5 py-3.5 font-semibold">Bill #</th>
                        <th className="px-5 py-3.5 font-semibold">Member</th>
                        <th className="px-5 py-3.5 font-semibold">Date</th>
                        <th className="px-5 py-3.5 font-semibold">Method</th>
                        <th className="px-5 py-3.5 font-semibold">Amount</th>
                        <th className="px-5 py-3.5 font-semibold">
                          Collected By
                        </th>
                        <th className="px-5 py-3.5 text-right font-semibold">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5]">
                      {filteredPayments.map((p) => (
                        <tr
                          key={p.payment_id}
                          className="hover:bg-neutral-50/70"
                        >
                          <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#111111]">
                            {p.bill_number}
                          </td>
                          <td className="px-5 py-3.5">
                            <Link
                              href={`/members/${p.member_id}`}
                              className="font-semibold text-[#111111] hover:text-[#FF6B00]"
                            >
                              {p.member_name}
                            </Link>
                            <p className="text-xs text-neutral-500">
                              {p.plan_name}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-neutral-700">
                            {formatDisplayDate(p.payment_date)}
                          </td>
                          <td className="px-5 py-3.5">
                            <Badge variant="secondary" className="uppercase">
                              {p.payment_method}
                            </Badge>
                            {p.transaction_ref ? (
                              <p className="mt-0.5 font-mono text-[10px] text-neutral-500">
                                {p.transaction_ref}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-5 py-3.5 font-bold tabular-nums text-[#16A34A]">
                            {formatINR(p.amount)}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-neutral-600">
                            {p.collected_by_name}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              {p.bill_id ? (
                                <Link href={`/payments/bills/${p.bill_id}`}>
                                  <Button variant="outline" size="sm">
                                    <Receipt className="mr-1.5 h-3.5 w-3.5" />
                                    Receipt
                                  </Button>
                                </Link>
                              ) : null}
                              {isOwner ? (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Refund / Adjust"
                                  onClick={() => setAdjustTarget(p)}
                                  className="text-neutral-500 hover:text-[#DC2626]"
                                >
                                  <RotateCcw className="h-4 w-4" />
                                </Button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Collect Payment Dialog */}
      <CollectPaymentDialog
        key={`${selectedMembershipId}-${collectOpen ? "open" : "closed"}`}
        open={collectOpen}
        onOpenChange={setCollectOpen}
        pendingBalances={pendingBalances}
        upiSettings={upiSettings}
        initialMembershipId={selectedMembershipId}
      />

      {/* Owner-only Adjustment Dialog */}
      {isOwner ? (
        <AdjustmentDialog
          key={adjustTarget?.payment_id ?? "no-adj"}
          open={Boolean(adjustTarget)}
          onOpenChange={(open) => {
            if (!open) setAdjustTarget(null);
          }}
          payment={adjustTarget}
        />
      ) : null}
    </div>
  );
}
