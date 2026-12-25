"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  CreditCard,
  MessageCircle,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { retryReceiptWhatsAppAction } from "@/lib/payments/actions";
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
import {
  matchesBillCreatorFilter,
  resolveBillCreatorDisplay,
  type BillCreatorFilter,
} from "@/lib/payments/bill-creator";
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
  const router = useRouter();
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
  const [creatorFilter, setCreatorFilter] = useState<BillCreatorFilter>("all");
  const [collectOpen, setCollectOpen] = useState(shouldOpenCollect);
  const [selectedMembershipId, setSelectedMembershipId] =
    useState(initialMembershipId);
  const [adjustTarget, setAdjustTarget] = useState<PaymentBillRow | null>(null);
  const [retryingBillId, setRetryingBillId] = useState<string | null>(null);

  async function handleRetryWhatsApp(billId: string, billNumber: string) {
    setRetryingBillId(billId);
    const res = await retryReceiptWhatsAppAction(billId);
    setRetryingBillId(null);

    if (res.status === "SENT" || res.status === "ALREADY_SENT") {
      toast.success(`WhatsApp PDF receipt sent for ${billNumber}.`);
    } else if (res.status === "SKIPPED_NO_CONSENT") {
      toast.info("Member opted out of WhatsApp receipts.");
    } else {
      toast.error(res.error ?? "WhatsApp delivery failed.");
    }
    router.refresh();
  }

  function renderReceiptShareBadge(
    sharedAt: string | null,
    waStatus: string | null
  ) {
    if (waStatus === "DELIVERED" || waStatus === "READ" || waStatus === "SENT") {
      return (
        <Badge className="bg-[#10B981]/15 text-[#34D399]">
          {waStatus}
        </Badge>
      );
    }
    if (waStatus === "FAILED") {
      return (
        <Badge className="bg-[#E11D48]/15 text-[#FDA4AF]">
          FAILED
        </Badge>
      );
    }
    if (waStatus === "SKIPPED_NO_CONSENT") {
      return (
        <Badge className="bg-[#161923] text-[#94A3B8]">
          Opted Out
        </Badge>
      );
    }
    if (sharedAt) {
      return (
        <Badge className="bg-[#10B981]/15 text-[#34D399]">
          Shared
        </Badge>
      );
    }
    return (
      <Badge className="bg-[#F59E0B]/15 text-[#FCD34D]">
        Awaiting Share
      </Badge>
    );
  }

  const q = search.trim().toLowerCase();

  const filteredPending = pendingBalances.filter(
    (p) =>
      !q ||
      p.member_name.toLowerCase().includes(q) ||
      p.member_phone.includes(q) ||
      p.plan_name.toLowerCase().includes(q)
  );

  const filteredPayments = payments.filter((p) => {
    const matchesSearch =
      !q ||
      p.member_name.toLowerCase().includes(q) ||
      p.member_phone.includes(q) ||
      p.bill_number.toLowerCase().includes(q);
    return matchesSearch && matchesBillCreatorFilter(p, creatorFilter);
  });

  function renderCreatedByBadge(p: PaymentBillRow) {
    const info = resolveBillCreatorDisplay(p);
    if (info.category === "owner") {
      return (
        <Badge className="bg-[#F97316]/15 text-[#F97316] hover:bg-[#F97316]/15">
          {info.label}
        </Badge>
      );
    }
    if (info.category === "trainer") {
      return (
        <Badge className="bg-[#6366F1]/15 text-[#A5B4FC] hover:bg-[#6366F1]/15">
          {info.label}
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="border-[#262B3D] text-[#94A3B8]">
        {info.label}
      </Badge>
    );
  }

  function openCollectFor(membershipId = "") {
    setSelectedMembershipId(membershipId);
    setCollectOpen(true);
  }

  function renderPaymentStatus(status: PendingBalanceItem["payment_status"]) {
    if (status === "overdue") {
      return (
        <Badge className="bg-[#E11D48]/15 text-[#E11D48] hover:bg-[#E11D48]/15">
          Overdue
        </Badge>
      );
    }
    if (status === "partially_paid") {
      return (
        <Badge className="bg-[#F59E0B]/15 text-[#FCD34D] hover:bg-[#F59E0B]/15">
          Partially Paid
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="text-[#94A3B8]">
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
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Payments &amp; Bills
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Collect full or partial installments via Cash or UPI and generate
            unique bills
          </p>
        </div>

        <Button
          onClick={() => openCollectFor("")}
          disabled={pendingBalances.length === 0}
          className="bg-[#F97316] text-white hover:bg-[#EA580C]"
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Collect Payment
        </Button>
      </div>

      {/* Search Bar */}
      <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
        <CardContent className="p-4">
          <div className="relative sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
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
            <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
              <CardContent className="p-0">
                {/* Mobile Card List */}
                <div className="divide-y divide-[#262B3D] md:hidden">
                  {filteredPending.map((item) => (
                    <div key={item.membership_id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/members/${item.member_id}`}
                            className="text-base font-semibold text-[#F8FAFC]"
                          >
                            {item.member_name}
                          </Link>
                          <p className="text-xs text-[#94A3B8]">
                            {item.member_phone} · {item.plan_name}
                          </p>
                        </div>
                        {renderPaymentStatus(item.payment_status)}
                      </div>

                      <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                        <span>
                          Paid {formatINR(item.total_paid)} /{" "}
                          {formatINR(item.fee_amount)}
                        </span>
                        <span className="text-sm font-bold tabular-nums text-[#E11D48]">
                          Due {formatINR(item.outstanding_amount)}
                        </span>
                      </div>

                      <Button
                        onClick={() => openCollectFor(item.membership_id)}
                        className="h-11 w-full bg-[#F97316] text-sm font-semibold text-white hover:bg-[#EA580C]"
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
                      <tr className="border-b border-[#262B3D] bg-[#161923]/60 text-xs uppercase text-[#94A3B8]">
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
                    <tbody className="divide-y divide-[#262B3D]">
                      {filteredPending.map((item) => (
                        <tr
                          key={item.membership_id}
                          className="hover:bg-[#161923]"
                        >
                          <td className="px-5 py-3.5">
                            <Link
                              href={`/members/${item.member_id}`}
                              className="font-semibold text-[#F8FAFC] hover:text-[#F97316]"
                            >
                              {item.member_name}
                            </Link>
                            <p className="text-xs text-[#94A3B8]">
                              {item.member_phone}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-[#E0E7FF]">
                            {item.plan_name}
                            <p className="text-xs text-[#94A3B8]">
                              {formatDisplayDate(item.start_date)} →{" "}
                              {formatDisplayDate(item.end_date)}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-xs tabular-nums text-[#E0E7FF]">
                            Fee: {formatINR(item.fee_amount)}
                            <br />
                            Paid: {formatINR(item.total_paid)}
                          </td>
                          <td className="px-5 py-3.5 font-bold tabular-nums text-[#E11D48]">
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
                              className="bg-[#F97316] text-white hover:bg-[#EA580C]"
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

        <TabsContent value="bills" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { value: "all", label: "All Bills" },
                { value: "owner", label: "Owner Generated" },
                { value: "trainer", label: "Trainer Generated" },
                { value: "legacy", label: "Legacy / Not Recorded" },
              ] as const
            ).map((opt) => (
              <Button
                key={opt.value}
                type="button"
                size="sm"
                variant={creatorFilter === opt.value ? "default" : "outline"}
                onClick={() => setCreatorFilter(opt.value)}
                className={
                  creatorFilter === opt.value
                    ? "bg-[#F97316] text-white hover:bg-[#EA580C]"
                    : "border-[#262B3D] bg-[#161923] text-[#94A3B8] hover:text-[#F8FAFC]"
                }
              >
                {opt.label}
              </Button>
            ))}
          </div>

          {filteredPayments.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title={
                creatorFilter === "all" && !q
                  ? "No bills recorded yet"
                  : "No matching bills found"
              }
              description={
                creatorFilter === "all" && !q
                  ? "Bills will appear here automatically after payments are collected."
                  : "Try adjusting your search or creator filter."
              }
            />
          ) : (
            <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
              <CardContent className="p-0">
                {/* Mobile Card List */}
                <div className="divide-y divide-[#262B3D] md:hidden">
                  {filteredPayments.map((p) => (
                    <div key={p.payment_id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs font-bold text-[#F8FAFC]">
                            {p.bill_number}
                          </p>
                          <Link
                            href={`/members/${p.member_id}`}
                            className="text-base font-semibold text-[#F8FAFC]"
                          >
                            {p.member_name}
                          </Link>
                          <p className="text-xs text-[#94A3B8]">
                            {p.plan_name} · {formatDisplayDate(p.payment_date)}
                          </p>
                          <div className="mt-1.5">{renderCreatedByBadge(p)}</div>
                        </div>
                        <div className="text-right">
                          <p className="text-base font-bold tabular-nums text-[#10B981]">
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
                            className="h-11 px-4 text-xs text-[#E11D48]"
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
                      <tr className="border-b border-[#262B3D] bg-[#161923]/60 text-xs uppercase text-[#94A3B8]">
                        <th className="px-5 py-3.5 font-semibold">Bill #</th>
                        <th className="px-5 py-3.5 font-semibold">Member</th>
                        <th className="px-5 py-3.5 font-semibold">Date</th>
                        <th className="px-5 py-3.5 font-semibold">Method</th>
                        <th className="px-5 py-3.5 font-semibold">Amount</th>
                        <th className="px-5 py-3.5 font-semibold">
                          Created By
                        </th>
                        <th className="px-5 py-3.5 font-semibold">WhatsApp</th>
                        <th className="px-5 py-3.5 text-right font-semibold">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#262B3D]">
                      {filteredPayments.map((p) => (
                        <tr
                          key={p.payment_id}
                          className="hover:bg-[#161923]"
                        >
                          <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#F8FAFC]">
                            {p.bill_number}
                          </td>
                          <td className="px-5 py-3.5">
                            <Link
                              href={`/members/${p.member_id}`}
                              className="font-semibold text-[#F8FAFC] hover:text-[#F97316]"
                            >
                              {p.member_name}
                            </Link>
                            <p className="text-xs text-[#94A3B8]">
                              {p.plan_name}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-[#E0E7FF]">
                            {formatDisplayDate(p.payment_date)}
                          </td>
                          <td className="px-5 py-3.5">
                            <Badge variant="secondary" className="uppercase">
                              {p.payment_method}
                            </Badge>
                            {p.transaction_ref ? (
                              <p className="mt-0.5 font-mono text-[10px] text-[#94A3B8]">
                                {p.transaction_ref}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-5 py-3.5 font-bold tabular-nums text-[#10B981]">
                            {formatINR(p.amount)}
                          </td>
                          <td className="px-5 py-3.5">
                            {renderCreatedByBadge(p)}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex flex-col items-start gap-1">
                              {renderReceiptShareBadge(
                                p.receipt_shared_at,
                                p.whatsapp_status
                              )}
                              {p.whatsapp_status === "FAILED" && p.whatsapp_error ? (
                                <span
                                  className="max-w-[160px] truncate text-[10px] text-[#FDA4AF]"
                                  title={p.whatsapp_error}
                                >
                                  {p.whatsapp_error}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              {p.bill_id && p.whatsapp_status === "FAILED" ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={retryingBillId === p.bill_id}
                                  onClick={() =>
                                    handleRetryWhatsApp(p.bill_id!, p.bill_number)
                                  }
                                  title="Retry Auto WhatsApp PDF Receipt"
                                  className="border-[#10B981]/40 text-[#34D399] hover:bg-[#10B981]/15"
                                >
                                  {retryingBillId === p.bill_id ? (
                                    <RefreshCw className="mr-1 h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <MessageCircle className="mr-1 h-3.5 w-3.5" />
                                  )}
                                  Retry
                                </Button>
                              ) : null}
                              {p.bill_id ? (
                                <Link href={`/payments/bills/${p.bill_id}`}>
                                  <Button variant="outline" size="sm">
                                    <Receipt className="mr-1.5 h-3.5 w-3.5" />
                                    {p.receipt_shared_at ? "Receipt" : "Share Receipt"}
                                  </Button>
                                </Link>
                              ) : null}
                              {isOwner ? (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Refund / Adjust"
                                  onClick={() => setAdjustTarget(p)}
                                  className="text-[#94A3B8] hover:text-[#E11D48]"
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
