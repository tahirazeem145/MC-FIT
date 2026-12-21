"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CreditCard,
  IdCard,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { PlanFormDialog } from "@/components/memberships/plan-form-dialog";
import { AssignMembershipDialog } from "@/components/memberships/assign-membership-dialog";
import { togglePlanActiveAction } from "@/lib/memberships/actions";
import type { MemberOption, MembershipRow } from "@/lib/memberships/queries";
import { formatDisplayDate, formatINR } from "@/lib/utils/format";
import type { MembershipPlan } from "@/types/database";
import { cn } from "@/lib/utils";

interface MembershipsClientProps {
  memberships: MembershipRow[];
  plans: MembershipPlan[];
  memberOptions: MemberOption[];
  isOwner: boolean;
  initialStatus: string;
}

export function MembershipsClient({
  memberships,
  plans,
  memberOptions,
  isOwner,
  initialStatus,
}: MembershipsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const preselectedMember =
    searchParams.get("renew") ?? searchParams.get("register") ?? "";
  const shouldOpenAssign = Boolean(
    preselectedMember || searchParams.get("action") === "renew"
  );

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatus || "all");
  const [assignOpen, setAssignOpen] = useState(shouldOpenAssign);
  const [assignMemberId, setAssignMemberId] = useState(preselectedMember);
  const [planDialogOpen, setPlanDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<MembershipPlan | null>(null);

  const filtered = memberships.filter((m) => {
    if (statusFilter !== "all" && m.membership_status !== statusFilter) {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.member_name.toLowerCase().includes(q) ||
      m.member_phone.includes(q) ||
      m.plan_name_snapshot.toLowerCase().includes(q)
    );
  });

  async function handleTogglePlan(plan: MembershipPlan) {
    const res = await togglePlanActiveAction(plan.id, !plan.is_active);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(
      plan.is_active ? "Plan deactivated." : "Plan activated."
    );
    router.refresh();
  }

  function openAssignForMember(memberId = "") {
    setAssignMemberId(memberId);
    setAssignOpen(true);
  }

  function renderStatusBadge(status: MembershipRow["membership_status"]) {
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
            Memberships &amp; Plans
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Register plans, track expiry dates, and manage renewals without
            overwriting history
          </p>
        </div>

        <Button
          onClick={() => openAssignForMember("")}
          className="bg-[#F97316] text-white hover:bg-[#EA580C]"
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Assign / Renew Plan
        </Button>
      </div>

      <Tabs defaultValue="memberships">
        <TabsList>
          <TabsTrigger value="memberships">
            Memberships ({memberships.length})
          </TabsTrigger>
          <TabsTrigger value="plans">Plans ({plans.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="memberships" className="mt-4 space-y-4">
          <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search member, phone, or plan..."
                  className="pl-9"
                />
              </div>

              <div className="flex flex-wrap gap-1 rounded-lg bg-[#161923] p-1">
                {[
                  { id: "all", label: "All" },
                  { id: "active", label: "Active" },
                  { id: "expiring_soon", label: "Expiring Soon" },
                  { id: "expired", label: "Expired" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-xs font-semibold transition",
                      statusFilter === opt.id
                        ? "bg-[#161923] text-white shadow-xs"
                        : "text-[#94A3B8] hover:text-[#F8FAFC]"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {filtered.length === 0 ? (
            <EmptyState
              icon={IdCard}
              title="No memberships found"
              description="Assign a membership plan to a member or adjust your filters."
            />
          ) : (
            <Card className="border-[#262B3D] bg-[#11131C]/95 shadow-xs">
              <CardContent className="p-0">
                {/* Mobile Card List */}
                <div className="divide-y divide-[#262B3D] md:hidden">
                  {filtered.map((ms) => (
                    <div key={ms.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/members/${ms.member_id}`}
                            className="text-base font-semibold text-[#F8FAFC]"
                          >
                            {ms.member_name}
                          </Link>
                          <p className="text-xs text-[#94A3B8]">
                            {ms.member_phone} · {ms.plan_name_snapshot}
                          </p>
                        </div>
                        {renderStatusBadge(ms.membership_status)}
                      </div>

                      <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                        <span>
                          {formatDisplayDate(ms.start_date)} →{" "}
                          {formatDisplayDate(ms.end_date)}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {ms.outstanding_amount > 0 ? (
                            <span className="text-[#E11D48]">
                              {formatINR(ms.outstanding_amount)} due
                            </span>
                          ) : (
                            <span className="text-[#10B981]">Paid</span>
                          )}
                        </span>
                      </div>

                      <div className="flex gap-2 pt-1">
                        {ms.outstanding_amount > 0 ? (
                          <Link
                            href={`/payments?membership=${ms.id}`}
                            className="flex-1"
                          >
                            <Button
                              variant="outline"
                              className="h-11 w-full text-xs font-semibold"
                            >
                              <CreditCard className="mr-1.5 h-4 w-4" />
                              Pay
                            </Button>
                          </Link>
                        ) : null}
                        <Button
                          variant="outline"
                          onClick={() => openAssignForMember(ms.member_id)}
                          className="h-11 flex-1 text-xs font-semibold text-[#F97316]"
                        >
                          <RefreshCw className="mr-1.5 h-4 w-4" />
                          Renew
                        </Button>
                      </div>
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
                        <th className="px-5 py-3.5 font-semibold">Validity</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                        <th className="px-5 py-3.5 font-semibold">Balance</th>
                        <th className="px-5 py-3.5 text-right font-semibold">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#262B3D]">
                      {filtered.map((ms) => (
                        <tr key={ms.id} className="hover:bg-[#161923]">
                          <td className="px-5 py-3.5">
                            <Link
                              href={`/members/${ms.member_id}`}
                              className="font-semibold text-[#F8FAFC] hover:text-[#F97316]"
                            >
                              {ms.member_name}
                            </Link>
                            <p className="text-xs text-[#94A3B8]">
                              {ms.member_phone}
                            </p>
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-[#F8FAFC]">
                              {ms.plan_name_snapshot}
                            </p>
                            {ms.renewed_from_id ? (
                              <span className="text-[11px] text-[#F97316]">
                                Renewal
                              </span>
                            ) : null}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[#E0E7FF]">
                            {formatDisplayDate(ms.start_date)} →{" "}
                            {formatDisplayDate(ms.end_date)}
                          </td>
                          <td className="px-5 py-3.5">
                            {renderStatusBadge(ms.membership_status)}
                          </td>
                          <td className="px-5 py-3.5 tabular-nums">
                            {ms.outstanding_amount > 0 ? (
                              <span className="font-semibold text-[#E11D48]">
                                {formatINR(ms.outstanding_amount)} due
                              </span>
                            ) : (
                              <span className="font-medium text-[#10B981]">
                                Paid
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              {ms.outstanding_amount > 0 ? (
                                <Link href={`/payments?membership=${ms.id}`}>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-xs"
                                  >
                                    <CreditCard className="mr-1 h-3.5 w-3.5" />
                                    Pay
                                  </Button>
                                </Link>
                              ) : null}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openAssignForMember(ms.member_id)}
                                className="text-xs text-[#F97316] hover:text-[#e05e00]"
                              >
                                <RefreshCw className="mr-1 h-3.5 w-3.5" />
                                Renew
                              </Button>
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

        <TabsContent value="plans" className="mt-4 space-y-4">
          {isOwner ? (
            <div className="flex justify-end">
              <Button
                onClick={() => {
                  setEditingPlan(null);
                  setPlanDialogOpen(true);
                }}
                className="bg-[#161923] text-white hover:bg-neutral-800"
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Create Plan
              </Button>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <Card
                key={plan.id}
                className={cn(
                  "border-[#262B3D] bg-[#11131C]/95 shadow-xs",
                  !plan.is_active && "opacity-65"
                )}
              >
                <CardContent className="flex flex-col justify-between gap-4 p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-[#F8FAFC]">
                        {plan.name}
                      </h3>
                      <Badge
                        variant={plan.is_active ? "default" : "secondary"}
                        className={
                          plan.is_active
                            ? "bg-[#10B981]/15 text-[#10B981] hover:bg-[#10B981]/15"
                            : ""
                        }
                      >
                        {plan.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <p className="mt-2 text-2xl font-bold tabular-nums text-[#F97316]">
                      {formatINR(plan.price)}
                    </p>
                    <p className="mt-1 text-xs text-[#94A3B8]">
                      Duration:{" "}
                      {plan.duration_months
                        ? `${plan.duration_months} Month(s)`
                        : `${plan.duration_days} Day(s)`}
                    </p>
                    {plan.description ? (
                      <p className="mt-2 text-xs text-[#94A3B8]">
                        {plan.description}
                      </p>
                    ) : null}
                  </div>

                  {isOwner ? (
                    <div className="flex gap-2 border-t border-[#262B3D] pt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setEditingPlan(plan);
                          setPlanDialogOpen(true);
                        }}
                      >
                        <Pencil className="mr-1.5 h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleTogglePlan(plan)}
                      >
                        <Power className="mr-1.5 h-3.5 w-3.5" />
                        {plan.is_active ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Assign / Renew Dialog */}
      <AssignMembershipDialog
        key={`${assignMemberId}-${assignOpen ? "open" : "closed"}`}
        open={assignOpen}
        onOpenChange={setAssignOpen}
        plans={plans}
        members={memberOptions}
        isOwner={isOwner}
        initialMemberId={assignMemberId}
      />

      {/* Owner Plan Dialog */}
      {isOwner ? (
        <PlanFormDialog
          key={editingPlan?.id ?? "new-plan"}
          open={planDialogOpen}
          onOpenChange={setPlanDialogOpen}
          plan={editingPlan}
        />
      ) : null}
    </div>
  );
}
