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
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { MemberFormDialog } from "@/components/members/member-form-dialog";
import {
  deleteMemberAction,
  toggleArchiveMemberAction,
} from "@/lib/members/actions";
import type { MemberProfileData } from "@/lib/members/queries";
import { formatDisplayDate, formatINR } from "@/lib/utils/format";

export function MemberProfileClient({
  data,
  isOwner = false,
}: {
  data: MemberProfileData;
  isOwner?: boolean;
}) {
  const router = useRouter();
  const { member, memberships, payments, summary } = data;
  const currentMembership = memberships[0] ?? null;

  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleConfirmDelete() {
    setDeleting(true);
    const res = await deleteMemberAction(member.id);
    setDeleting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(`${member.full_name} permanently deleted.`);
    setDeleteOpen(false);
    router.push("/members");
    router.refresh();
  }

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
              <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
                {member.full_name}
              </h1>
              {member.is_archived ? (
                <Badge variant="secondary">Archived</Badge>
              ) : null}
            </div>
            <p className="text-sm text-[#94A3B8]">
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
            <Button className="bg-[#F97316] text-white hover:bg-[#EA580C]">
              <RefreshCw className="mr-1.5 h-4 w-4" />
              {currentMembership ? "Renew Membership" : "Assign Membership"}
            </Button>
          </Link>

          {summary.totalOutstanding > 0 ? (
            <Link href={`/payments?member=${member.id}`}>
              <Button variant="outline" className="border-[#262B3D]">
                <CreditCard className="mr-1.5 h-4 w-4" />
                Collect Payment
              </Button>
            </Link>
          ) : null}

          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil className="mr-1.5 h-4 w-4" />
            Edit
          </Button>

          {isOwner ? (
            <Button
              variant="outline"
              onClick={() => setDeleteOpen(true)}
              className="border-[#E11D48]/40 text-[#FDA4AF] hover:bg-[#E11D48]/15"
            >
              <Trash2 className="mr-1.5 h-4 w-4" />
              Delete
            </Button>
          ) : null}

          <Button
            variant="outline"
            onClick={() => setArchiveOpen(true)}
            className={
              member.is_archived
                ? "text-[#10B981]"
                : "text-[#94A3B8] hover:text-[#E11D48]"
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
        <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
              Current Plan
            </p>
            <p className="mt-2 text-lg font-bold text-[#F8FAFC]">
              {currentMembership?.plan_name_snapshot ?? "No Active Plan"}
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {currentMembership
                ? `${formatDisplayDate(currentMembership.start_date)} → ${formatDisplayDate(currentMembership.end_date)}`
                : "Assign a membership plan"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
              Total Membership Fee
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#F8FAFC]">
              {formatINR(summary.totalFees)}
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Across {memberships.length} membership(s)
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
              Total Paid
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#10B981]">
              {formatINR(summary.totalPaid)}
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {payments.length} transaction(s)
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
          <CardContent className="p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
              Outstanding Balance
            </p>
            <p
              className={`mt-2 text-2xl font-bold tabular-nums ${
                summary.totalOutstanding > 0
                  ? "text-[#E11D48]"
                  : "text-[#F8FAFC]"
              }`}
            >
              {formatINR(summary.totalOutstanding)}
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {summary.totalOutstanding > 0 ? "Payment due" : "All settled"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Personal Details + History Tabs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-bold text-[#F8FAFC]">
              Personal Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-[#94A3B8]" />
              <div>
                <p className="text-xs text-[#94A3B8]">Phone Number</p>
                <p className="font-medium text-[#F8FAFC]">{member.phone}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-[#94A3B8]" />
              <div>
                <p className="text-xs text-[#94A3B8]">Email</p>
                <p className="font-medium text-[#F8FAFC]">
                  {member.email ?? "Not provided"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Calendar className="h-4 w-4 text-[#94A3B8]" />
              <div>
                <p className="text-xs text-[#94A3B8]">Joining Date</p>
                <p className="font-medium text-[#F8FAFC]">
                  {formatDisplayDate(member.joining_date)}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs text-[#94A3B8]">Gender</p>
              <p className="mt-0.5 font-medium capitalize text-[#F8FAFC]">
                {member.gender ?? "Not specified"}
              </p>
            </div>

            <div>
              <p className="text-xs text-[#94A3B8]">Notes</p>
              <p className="mt-0.5 whitespace-pre-wrap text-[#E0E7FF]">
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
              <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
                <CardContent className="p-5">
                  {memberships.length === 0 ? (
                    <EmptyState
                      icon={IdCard}
                      title="No memberships yet"
                      description="Assign a membership plan to start tracking validity and payments."
                    />
                  ) : (
                    <div className="divide-y divide-[#262B3D]">
                      {memberships.map((ms) => (
                        <div
                          key={ms.id}
                          className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-[#F8FAFC]">
                                {ms.plan_name_snapshot}
                              </p>
                              <Badge variant="outline" className="text-[10px] capitalize">
                                {ms.membership_status.replace("_", " ")}
                              </Badge>
                            </div>
                            <p className="text-xs text-[#94A3B8]">
                              {formatDisplayDate(ms.start_date)} →{" "}
                              {formatDisplayDate(ms.end_date)}
                            </p>
                          </div>

                          <div className="text-left sm:text-right">
                            <p className="text-sm font-semibold tabular-nums text-[#F8FAFC]">
                              Fee: {formatINR(ms.fee_amount)} · Paid:{" "}
                              {formatINR(ms.total_paid)}
                            </p>
                            <p className="text-xs tabular-nums text-[#94A3B8]">
                              Balance:{" "}
                              <span
                                className={
                                  ms.outstanding_amount > 0
                                    ? "font-semibold text-[#E11D48]"
                                    : "text-[#10B981]"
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
              <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
                <CardContent className="p-5">
                  {payments.length === 0 ? (
                    <EmptyState
                      icon={Receipt}
                      title="No payments recorded"
                      description="Installments and bills for this member will appear here."
                    />
                  ) : (
                    <div className="divide-y divide-[#262B3D]">
                      {payments.map((p) => (
                        <div
                          key={p.id}
                          className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <p className="font-semibold text-[#F8FAFC]">
                              <span className="font-mono text-xs text-[#94A3B8]">
                                {p.bill_number ?? "BILL"}
                              </span>{" "}
                              · {formatDisplayDate(p.payment_date)}
                            </p>
                            <p className="text-xs text-[#94A3B8]">
                              Method: {p.payment_method.toUpperCase()}
                              {p.transaction_ref
                                ? ` · Ref: ${p.transaction_ref}`
                                : ""}{" "}
                              · Collected by {p.collected_by_name}
                            </p>
                          </div>
                          <div className="text-left sm:text-right">
                            <p className="text-sm font-bold tabular-nums text-[#10B981]">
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

      {/* Permanent Delete Confirmation (Owner Only) */}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Member Permanently?"
        description={`This will permanently delete ${member.full_name} and all their memberships, payments, bills, reminders, and stored PDF receipts from the database. This action cannot be undone.`}
        confirmLabel="Delete Permanently"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
