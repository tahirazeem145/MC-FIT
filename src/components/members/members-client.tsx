"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { MemberFormDialog } from "@/components/members/member-form-dialog";
import { CompleteRegistrationDialog } from "@/components/members/complete-registration-dialog";
import {
  deleteMemberAction,
  toggleArchiveMemberAction,
} from "@/lib/members/actions";
import type { MemberListRow } from "@/lib/members/queries";
import type { UpiSettingsInfo } from "@/lib/payments/queries";
import type { MembershipPlan } from "@/types/database";
import { formatDisplayDate, formatINR } from "@/lib/utils/format";
import { cn } from "@/lib/utils";

interface MembersClientProps {
  members: MemberListRow[];
  totalCount: number;
  page: number;
  pageSize: number;
  initialSearch: string;
  initialTab: "active" | "archived";
  plans: MembershipPlan[];
  upiSettings: UpiSettingsInfo;
  isOwner: boolean;
}

export function MembersClient({
  members,
  totalCount,
  page,
  pageSize,
  initialSearch,
  initialTab,
  plans,
  upiSettings,
  isOwner,
}: MembersClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [addOpen, setAddOpen] = useState(
    searchParams.get("action") === "new"
  );
  const [editingMember, setEditingMember] = useState<MemberListRow | null>(
    null
  );
  const [archiveTarget, setArchiveTarget] = useState<MemberListRow | null>(
    null
  );
  const [archiving, setArchiving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MemberListRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  function updateUrl(params: {
    q?: string;
    tab?: "active" | "archived";
    page?: number;
  }) {
    const next = new URLSearchParams();
    const q = params.q !== undefined ? params.q : searchInput;
    const tab = params.tab ?? initialTab;
    const nextPage = params.page ?? 1;

    if (q.trim()) next.set("q", q.trim());
    if (tab === "archived") next.set("tab", "archived");
    if (nextPage > 1) next.set("page", String(nextPage));

    const qs = next.toString();
    router.push(qs ? `/members?${qs}` : "/members");
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== initialSearch) {
        updateUrl({ q: searchInput, page: 1 });
      }
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  async function handleConfirmArchive() {
    if (!archiveTarget) return;
    setArchiving(true);
    const shouldArchive = !archiveTarget.is_archived;
    const res = await toggleArchiveMemberAction(
      archiveTarget.id,
      shouldArchive
    );
    setArchiving(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(
      shouldArchive ? "Member archived." : "Member restored to active list."
    );
    setArchiveTarget(null);
    router.refresh();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await deleteMemberAction(deleteTarget.id);
    setDeleting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(`${deleteTarget.full_name} permanently deleted.`);
    setDeleteTarget(null);
    router.refresh();
  }

  function renderStatusBadge(status: MemberListRow["membership_status"]) {
    if (!status) {
      return (
        <Badge variant="outline" className="text-xs text-[#94A3B8]">
          No Plan
        </Badge>
      );
    }
    if (status === "active") {
      return (
        <Badge className="bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981]/15">
          Active
        </Badge>
      );
    }
    if (status === "expiring_soon") {
      return (
        <Badge className="bg-[#F59E0B]/15 text-[#FCD34D] hover:bg-[#F59E0B]/15">
          Expiring Soon
        </Badge>
      );
    }
    return (
      <Badge className="bg-[#E11D48]/15 text-[#E11D48] hover:bg-[#E11D48]/15">
        Expired
      </Badge>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Members
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Manage gym members, contact records, and membership profiles
          </p>
        </div>

        <Button
          onClick={() => setAddOpen(true)}
          className="bg-[#F97316] text-white hover:bg-[#EA580C]"
        >
          <UserPlus className="mr-1.5 h-4 w-4" />
          Add Member
        </Button>
      </div>

      {/* Filters & Search */}
      <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name or phone number..."
              className="pl-9"
            />
          </div>

          <div className="flex items-center rounded-lg bg-[#161923] p-1">
            <button
              type="button"
              onClick={() => updateUrl({ tab: "active", page: 1 })}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                initialTab === "active"
                  ? "bg-[#161923] text-white shadow-xs"
                  : "text-[#94A3B8] hover:text-[#F8FAFC]"
              )}
            >
              Active Members
            </button>
            <button
              type="button"
              onClick={() => updateUrl({ tab: "archived", page: 1 })}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                initialTab === "archived"
                  ? "bg-[#161923] text-white shadow-xs"
                  : "text-[#94A3B8] hover:text-[#F8FAFC]"
              )}
            >
              Archived
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Member List */}
      {members.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            initialSearch
              ? "No matching members found"
              : initialTab === "archived"
                ? "No archived members"
                : "No members registered yet"
          }
          description={
            initialSearch
              ? "Try searching with a different name or 10-digit phone number."
              : "Click Add Member to register your first gym member."
          }
          action={
            initialTab === "active" && !initialSearch ? (
              <Button
                onClick={() => setAddOpen(true)}
                className="bg-[#F97316] text-white hover:bg-[#EA580C]"
              >
                <UserPlus className="mr-1.5 h-4 w-4" />
                Add Member
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
          <CardContent className="p-0">
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#262B3D] bg-[#161923]/60 text-xs uppercase text-[#94A3B8]">
                    <th className="px-5 py-3.5 font-semibold">Member</th>
                    <th className="px-5 py-3.5 font-semibold">Joining Date</th>
                    <th className="px-5 py-3.5 font-semibold">Current Plan</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 font-semibold">Outstanding</th>
                    <th className="px-5 py-3.5 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262B3D]">
                  {members.map((m) => (
                    <tr key={m.id} className="hover:bg-[#161923]">
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/members/${m.id}`}
                          className="font-semibold text-[#F8FAFC] hover:text-[#F97316]"
                        >
                          {m.full_name}
                        </Link>
                        <p className="text-xs text-[#94A3B8]">{m.phone}</p>
                      </td>
                      <td className="px-5 py-3.5 text-[#E0E7FF]">
                        {formatDisplayDate(m.joining_date)}
                      </td>
                      <td className="px-5 py-3.5 text-[#E0E7FF]">
                        {m.latest_plan_name ?? "—"}
                        {m.latest_end_date ? (
                          <p className="text-xs text-[#94A3B8]">
                            Ends {formatDisplayDate(m.latest_end_date)}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5">
                        {renderStatusBadge(m.membership_status)}
                      </td>
                      <td className="px-5 py-3.5 font-semibold tabular-nums">
                        {m.outstanding_amount > 0 ? (
                          <span className="text-[#E11D48]">
                            {formatINR(m.outstanding_amount)}
                          </span>
                        ) : (
                          <span className="text-[#94A3B8]">₹0</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link href={`/members/${m.id}`}>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="View Profile"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </Link>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Edit Member"
                            onClick={() => setEditingMember(m)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {isOwner ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Delete Member"
                              onClick={() => setDeleteTarget(m)}
                              className="text-[#94A3B8] hover:text-[#E11D48]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="icon"
                            title={
                              m.is_archived ? "Restore Member" : "Archive Member"
                            }
                            onClick={() => setArchiveTarget(m)}
                            className={
                              m.is_archived
                                ? "text-[#10B981]"
                                : "text-[#94A3B8] hover:text-[#E11D48]"
                            }
                          >
                            {m.is_archived ? (
                              <ArchiveRestore className="h-4 w-4" />
                            ) : (
                              <Archive className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="divide-y divide-[#262B3D] md:hidden">
              {members.map((m) => (
                <div key={m.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/members/${m.id}`}
                        className="text-base font-semibold text-[#F8FAFC]"
                      >
                        {m.full_name}
                      </Link>
                      <p className="text-xs text-[#94A3B8]">
                        {m.phone} · Joined {formatDisplayDate(m.joining_date)}
                      </p>
                    </div>
                    {renderStatusBadge(m.membership_status)}
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span>Plan: {m.latest_plan_name ?? "None"}</span>
                    <span className="font-semibold tabular-nums">
                      Due:{" "}
                      <span
                        className={
                          m.outstanding_amount > 0
                            ? "text-[#E11D48]"
                            : "text-[#E0E7FF]"
                        }
                      >
                        {formatINR(m.outstanding_amount)}
                      </span>
                    </span>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <Link href={`/members/${m.id}`} className="flex-1">
                      <Button variant="outline" size="sm" className="w-full">
                        View Profile
                      </Button>
                    </Link>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingMember(m)}
                    >
                      Edit
                    </Button>
                    {isOwner ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleteTarget(m)}
                        className="border-[#E11D48]/40 text-[#FDA4AF] hover:bg-[#E11D48]/15"
                      >
                        Delete
                      </Button>
                    ) : null}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setArchiveTarget(m)}
                    >
                      {m.is_archived ? "Restore" : "Archive"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination Footer */}
            <div className="flex items-center justify-between border-t border-[#262B3D] px-5 py-3 text-xs text-[#94A3B8]">
              <span>
                Showing {(page - 1) * pageSize + 1}–
                {Math.min(page * pageSize, totalCount)} of {totalCount}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => updateUrl({ page: page - 1 })}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => updateUrl({ page: page + 1 })}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Complete Member Registration Dialog (Member + Membership + Payment) */}
      <CompleteRegistrationDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        plans={plans}
        upiSettings={upiSettings}
        isOwner={isOwner}
      />

      {/* Edit Member Dialog */}
      <MemberFormDialog
        open={Boolean(editingMember)}
        onOpenChange={(open) => {
          if (!open) setEditingMember(null);
        }}
        member={editingMember}
        redirectToProfileOnCreate={false}
      />

      {/* Archive / Restore Confirmation */}
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
        title={
          archiveTarget?.is_archived ? "Restore Member?" : "Archive Member?"
        }
        description={
          archiveTarget?.is_archived
            ? `Restore ${archiveTarget?.full_name} back to the active members list?`
            : `Archive ${archiveTarget?.full_name}? All historical memberships, payments, and bills will be preserved.`
        }
        confirmLabel={archiveTarget?.is_archived ? "Restore" : "Archive"}
        variant={archiveTarget?.is_archived ? "default" : "destructive"}
        loading={archiving}
        onConfirm={handleConfirmArchive}
      />

      {/* Permanent Delete Confirmation (Owner Only) */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Member Permanently?"
        description={`This will permanently delete ${deleteTarget?.full_name} and all their memberships, payments, bills, reminders, and stored PDF receipts from the database. This action cannot be undone.`}
        confirmLabel="Delete Permanently"
        variant="destructive"
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
