"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Calendar,
  CreditCard,
  IdCard,
  Mail,
  Pencil,
  Phone,
  Receipt,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { MemberFormDialog } from "@/components/members/member-form-dialog";
import { toggleArchiveMemberAction } from "@/lib/members/actions";
import type { MemberProfileData } from "@/lib/members/queries";
import { formatDisplayDate, formatINR } from "@/lib/utils/format";

export function MemberProfileClient({ data }: { data: MemberProfileData }) {
  const router = useRouter();
  const { member, memberships, payments, summary } = data;
  const currentMembership = memberships[0] ?? null;

  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

  async function handleConfirmArchive() {
    setArchiving(true);
    const shouldArchive = !member.is_archived;
    const res = await toggleArchiveMemberAction(member.id, shouldArchive);
    setArchiving(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(
      shouldArchive ? "Member archived." : "Member restored to active list."
    );
    setArchiveOpen(false);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Back + Actions Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/members">
            <Button variant="outline" size="icon" aria-label="Back to Members">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-[#F7F7FA] sm:text-3xl">
                {member.full_name}
              </h1>
              {member.is_archived ? (
                <Badge variant="secondary">Archived</Badge>
              ) : null}
            </div>
            <p className="text-sm text-[#A5A5B2]">
              Joined {formatDisplayDate(member.joining_date)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={
              currentMembership
                ? `/memberships?renew=${member.id}`
                : `/memberships?register=${member.id}`
            }
          >
            <Button className="bg-[#FF6B00] text-white hover:bg-[#e05e00]">
              <RefreshCw className="mr-1.5 h-4 w-4" />
              {currentMembership ? "Renew Membership" : "Assign Membership"}
            </Button>
          </Link>

          {summary.totalOutstanding > 0 ? (
            <Link href={`/payments?member=${member.id}`}>
              <Button variant="outline" className="border-[#111111]">
                <CreditCard className="mr-1.5 h-4 w-4" />
                Collect Payment
              </Button>
            </Link>
          ) : null}

          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil className="mr-1.5 h-4 w-4" />
            Edit
          </Button>

          <Button
            variant="outline"
            onClick={() => setArchiveOpen(true)}
            className={
              member.is_archived
                ? "text-[#16A34A]"
                : "text-neutral-600 hover:text-[#DC2626]"
            }
          >
            {member.is_archived ? (
              <>
                <ArchiveRestore className="mr-1.5 h-4 w-4" />
                Restore
              </>
            ) : (
              <>
                <Archive className="mr-1.5 h-4 w-4" />
                Archive
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Top Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-[#E5E5E5] bg-white shadow-xs">
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              Current Plan
            </p>
            <p className="mt-2 text-lg font-bold text-[#111111]">
              {currentMembership?.plan_name_snapshot ?? "No Active Plan"}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {currentMembership
                ? `${formatDisplayDate(currentMembership.start_date)} → ${formatDisplayDate(currentMembership.end_date)}`
                : "Assign a membership plan"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#E5E5E5] bg-white shadow-xs">
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              Total Membership Fee
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#111111]">
              {formatINR(summary.totalFees)}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Across {memberships.length} membership(s)
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#E5E5E5] bg-white shadow-xs">
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              Total Paid
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#16A34A]">
              {formatINR(summary.totalPaid)}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {payments.length} transaction(s)
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#E5E5E5] bg-white shadow-xs">
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              Outstanding Balance
            </p>
            <p
              className={`mt-2 text-2xl font-bold tabular-nums ${
                summary.totalOutstanding > 0
                  ? "text-[#DC2626]"
                  : "text-[#111111]"
              }`}
            >
              {formatINR(summary.totalOutstanding)}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {summary.totalOutstanding > 0 ? "Payment due" : "All settled"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Personal Details + History Tabs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border-[#E5E5E5] bg-white shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-bold text-[#111111]">
              Personal Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-neutral-400" />
              <div>
                <p className="text-xs text-neutral-500">Phone Number</p>
                <p className="font-medium text-[#111111]">{member.phone}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-neutral-400" />
              <div>
                <p className="text-xs text-neutral-500">Email</p>
                <p className="font-medium text-[#111111]">
                  {member.email ?? "Not provided"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Calendar className="h-4 w-4 text-neutral-400" />
              <div>
                <p className="text-xs text-neutral-500">Joining Date</p>
                <p className="font-medium text-[#111111]">
                  {formatDisplayDate(member.joining_date)}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs text-neutral-500">Gender</p>
              <p className="mt-0.5 font-medium capitalize text-[#111111]">
                {member.gender ?? "Not specified"}
              </p>
            </div>

            <div>
              <p className="text-xs text-neutral-500">Notes</p>
              <p className="mt-0.5 whitespace-pre-wrap text-neutral-700">
                {member.notes ?? "No notes added."}
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="lg:col-span-2">
          <Tabs defaultValue="memberships">
            <TabsList className="mb-4">
              <TabsTrigger value="memberships">
                Memberships ({memberships.length})
              </TabsTrigger>
              <TabsTrigger value="payments">
                Payments &amp; Bills ({payments.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="memberships">
              <Card className="border-[#E5E5E5] bg-white shadow-xs">
                <CardContent className="p-5">
                  {memberships.length === 0 ? (
                    <EmptyState
                      icon={IdCard}
                      title="No memberships yet"
                      description="Assign a membership plan to start tracking validity and payments."
                    />
                  ) : (
                    <div className="divide-y divide-[#E5E5E5]">
                      {memberships.map((ms) => (
                        <div
                          key={ms.id}
                          className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-[#111111]">
                                {ms.plan_name_snapshot}
                              </p>
                              <Badge variant="outline" className="text-[10px] capitalize">
                                {ms.membership_status.replace("_", " ")}
                              </Badge>
                            </div>
                            <p className="text-xs text-neutral-500">
                              {formatDisplayDate(ms.start_date)} →{" "}
                              {formatDisplayDate(ms.end_date)}
                            </p>
                          </div>

                          <div className="text-left sm:text-right">
                            <p className="text-sm font-semibold tabular-nums text-[#111111]">
                              Fee: {formatINR(ms.fee_amount)} · Paid:{" "}
                              {formatINR(ms.total_paid)}
                            </p>
                            <p className="text-xs tabular-nums text-neutral-500">
                              Balance:{" "}
                              <span
                                className={
                                  ms.outstanding_amount > 0
                                    ? "font-semibold text-[#DC2626]"
                                    : "text-[#16A34A]"
                                }
                              >
                                {formatINR(ms.outstanding_amount)}
                              </span>
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="payments">
              <Card className="border-[#E5E5E5] bg-white shadow-xs">
                <CardContent className="p-5">
                  {payments.length === 0 ? (
                    <EmptyState
                      icon={Receipt}
                      title="No payments recorded"
                      description="Installments and bills for this member will appear here."
                    />
                  ) : (
                    <div className="divide-y divide-[#E5E5E5]">
                      {payments.map((p) => (
                        <div
                          key={p.id}
                          className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <p className="font-semibold text-[#111111]">
                              <span className="font-mono text-xs text-neutral-600">
                                {p.bill_number ?? "BILL"}
                              </span>{" "}
                              · {formatDisplayDate(p.payment_date)}
                            </p>
                            <p className="text-xs text-neutral-500">
                              Method: {p.payment_method.toUpperCase()}
                              {p.transaction_ref
                                ? ` · Ref: ${p.transaction_ref}`
                                : ""}{" "}
                              · Collected by {p.collected_by_name}
                            </p>
                          </div>
                          <div className="text-left sm:text-right">
                            <p className="text-sm font-bold tabular-nums text-[#16A34A]">
                              {formatINR(p.amount)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Edit Member Dialog */}
      <MemberFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        member={member}
        redirectToProfileOnCreate={false}
      />

      {/* Archive / Restore Confirmation */}
      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title={member.is_archived ? "Restore Member?" : "Archive Member?"}
        description={
          member.is_archived
            ? `Restore ${member.full_name} back to the active members list?`
            : `Archive ${member.full_name}? All historical memberships, payments, and bills will be preserved.`
        }
        confirmLabel={member.is_archived ? "Restore" : "Archive"}
        variant={member.is_archived ? "default" : "destructive"}
        loading={archiving}
        onConfirm={handleConfirmArchive}
      />
    </div>
  );
}
