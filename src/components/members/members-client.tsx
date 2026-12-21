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
import { toggleArchiveMemberAction } from "@/lib/members/actions";
import type { MemberListRow } from "@/lib/members/queries";
import { formatDisplayDate, formatINR } from "@/lib/utils/format";
import { cn } from "@/lib/utils";

interface MembersClientProps {
  members: MemberListRow[];
  totalCount: number;
  page: number;
  pageSize: number;
  initialSearch: string;
  initialTab: "active" | "archived";
}

export function MembersClient({
  members,
  totalCount,
  page,
  pageSize,
  initialSearch,
  initialTab,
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

  function renderStatusBadge(status: MemberListRow["membership_status"]) {
    if (!status) {
      return (
        <Badge variant="outline" className="text-xs text-neutral-500">
          No Plan
        </Badge>
      );
    }
    if (status === "active") {
      return (
        <Badge className="bg-emerald-100 text-[#16A34A] hover:bg-emerald-100">
          Active
        </Badge>
      );
    }
    if (status === "expiring_soon") {
      return (
        <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">
          Expiring Soon
        </Badge>
      );
    }
    return (
      <Badge className="bg-red-100 text-[#DC2626] hover:bg-red-100">
        Expired
      </Badge>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F7F7FA] sm:text-3xl">
            Members
          </h1>
          <p className="text-sm text-[#A5A5B2]">
            Manage gym members, contact records, and membership profiles
          </p>
        </div>

        <Button
          onClick={() => setAddOpen(true)}
          className="bg-[#FF6B00] text-white hover:bg-[#e05e00]"
        >
          <UserPlus className="mr-1.5 h-4 w-4" />
          Add Member
        </Button>
      </div>

      {/* Filters & Search */}
      <Card className="border-[#E5E5E5] bg-white shadow-xs">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name or phone number..."
              className="pl-9"
            />
          </div>

          <div className="flex items-center rounded-lg bg-neutral-100 p-1">
            <button
              type="button"
              onClick={() => updateUrl({ tab: "active", page: 1 })}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                initialTab === "active"
                  ? "bg-[#111111] text-white shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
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
                  ? "bg-[#111111] text-white shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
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
                className="bg-[#FF6B00] text-white hover:bg-[#e05e00]"
              >
                <UserPlus className="mr-1.5 h-4 w-4" />
                Add Member
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="border-[#E5E5E5] bg-white shadow-xs">
          <CardContent className="p-0">
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E5E5] bg-neutral-50/60 text-xs uppercase text-neutral-500">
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
                <tbody className="divide-y divide-[#E5E5E5]">
                  {members.map((m) => (
                    <tr key={m.id} className="hover:bg-neutral-50/70">
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/members/${m.id}`}
                          className="font-semibold text-[#111111] hover:text-[#FF6B00]"
                        >
                          {m.full_name}
                        </Link>
                        <p className="text-xs text-neutral-500">{m.phone}</p>
                      </td>
                      <td className="px-5 py-3.5 text-neutral-700">
                        {formatDisplayDate(m.joining_date)}
                      </td>
                      <td className="px-5 py-3.5 text-neutral-700">
                        {m.latest_plan_name ?? "—"}
                        {m.latest_end_date ? (
                          <p className="text-xs text-neutral-500">
                            Ends {formatDisplayDate(m.latest_end_date)}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5">
                        {renderStatusBadge(m.membership_status)}
                      </td>
                      <td className="px-5 py-3.5 font-semibold tabular-nums">
                        {m.outstanding_amount > 0 ? (
                          <span className="text-[#DC2626]">
                            {formatINR(m.outstanding_amount)}
                          </span>
                        ) : (
                          <span className="text-neutral-500">₹0</span>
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
                          <Button
                            variant="ghost"
                            size="icon"
                            title={
                              m.is_archived ? "Restore Member" : "Archive Member"
                            }
                            onClick={() => setArchiveTarget(m)}
                            className={
                              m.is_archived
                                ? "text-[#16A34A]"
                                : "text-neutral-500 hover:text-[#DC2626]"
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
            <div className="divide-y divide-[#E5E5E5] md:hidden">
              {members.map((m) => (
                <div key={m.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/members/${m.id}`}
                        className="text-base font-semibold text-[#111111]"
                      >
                        {m.full_name}
                      </Link>
                      <p className="text-xs text-neutral-500">
                        {m.phone} · Joined {formatDisplayDate(m.joining_date)}
                      </p>
                    </div>
                    {renderStatusBadge(m.membership_status)}
                  </div>

                  <div className="flex items-center justify-between text-xs text-neutral-600">
                    <span>Plan: {m.latest_plan_name ?? "None"}</span>
                    <span className="font-semibold tabular-nums">
                      Due:{" "}
                      <span
                        className={
                          m.outstanding_amount > 0
                            ? "text-[#DC2626]"
                            : "text-neutral-700"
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
            <div className="flex items-center justify-between border-t border-[#E5E5E5] px-5 py-3 text-xs text-neutral-500">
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

      {/* Add Member Dialog */}
      <MemberFormDialog open={addOpen} onOpenChange={setAddOpen} />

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
    </div>
  );
}
