"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, addMonths, format, parseISO } from "date-fns";
import { Calendar, Info } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { assignMembershipAction } from "@/lib/memberships/actions";
import type { MemberOption } from "@/lib/memberships/queries";
import { formatDisplayDate, formatINR, getTodayIST } from "@/lib/utils/format";
import type { MembershipPlan } from "@/types/database";

interface AssignMembershipDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plans: MembershipPlan[];
  members: MemberOption[];
  isOwner: boolean;
  initialMemberId?: string;
}

function calculatePlanEndDate(startDateStr: string, plan?: MembershipPlan): string {
  if (!plan || !startDateStr) return startDateStr;
  const start = parseISO(startDateStr);
  if (plan.duration_months) {
    return format(addMonths(start, plan.duration_months), "yyyy-MM-dd");
  }
  if (plan.duration_days) {
    return format(addDays(start, plan.duration_days), "yyyy-MM-dd");
  }
  return startDateStr;
}

function getSuggestedStartDate(member?: MemberOption): string {
  const todayIST = getTodayIST();
  if (!member?.latest_end_date) return todayIST;
  // Early renewal stacking: if current membership hasn't expired yet, stack right after end_date.
  if (member.latest_end_date >= todayIST) {
    return format(addDays(parseISO(member.latest_end_date), 1), "yyyy-MM-dd");
  }
  return todayIST;
}

export function AssignMembershipDialog({
  open,
  onOpenChange,
  plans,
  members,
  isOwner,
  initialMemberId = "",
}: AssignMembershipDialogProps) {
  const router = useRouter();
  const activePlans = useMemo(() => plans.filter((p) => p.is_active), [plans]);
  const initialMember = members.find((m) => m.id === initialMemberId);

  const [memberId, setMemberId] = useState(initialMemberId);
  const [planId, setPlanId] = useState(activePlans[0]?.id ?? "");
  const [startDate, setStartDate] = useState(
    getSuggestedStartDate(initialMember)
  );
  const [useCustomEndDate, setUseCustomEndDate] = useState(false);
  const [customEndDate, setCustomEndDate] = useState("");
  const [feeOverride, setFeeOverride] = useState(
    activePlans[0] ? String(activePlans[0].price) : ""
  );
  const [paymentDueDate, setPaymentDueDate] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedMember = members.find((m) => m.id === memberId);
  const selectedPlan = activePlans.find((p) => p.id === planId);
  const computedEndDate = useMemo(
    () => calculatePlanEndDate(startDate, selectedPlan),
    [startDate, selectedPlan]
  );
  const finalEndDate = useCustomEndDate && customEndDate ? customEndDate : computedEndDate;

  const isEarlyRenewal = Boolean(
    selectedMember?.latest_end_date &&
      selectedMember.latest_end_date >= getTodayIST()
  );

  function handleMemberChange(nextId: string | null) {
    const id = nextId ?? "";
    setMemberId(id);
    const m = members.find((x) => x.id === id);
    setStartDate(getSuggestedStartDate(m));
  }

  function handlePlanChange(nextPlanId: string | null) {
    const id = nextPlanId ?? "";
    setPlanId(id);
    const p = activePlans.find((x) => x.id === id);
    if (p) {
      setFeeOverride(String(p.price));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!memberId || !planId) {
      toast.error("Please select both a member and a plan.");
      return;
    }

    setSubmitting(true);
    const res = await assignMembershipAction({
      member_id: memberId,
      plan_id: planId,
      renewed_from_id: selectedMember?.latest_membership_id ?? null,
      start_date: startDate,
      end_date: finalEndDate,
      fee_override: isOwner ? Number(feeOverride) : undefined,
      payment_due_date: paymentDueDate || undefined,
    });
    setSubmitting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(
      selectedMember?.latest_membership_id
        ? "Membership renewed! Proceeding to payment..."
        : "Membership assigned! Proceeding to payment..."
    );
    onOpenChange(false);
    router.push(`/payments?membership=${res.membershipId}`);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>
            {selectedMember?.latest_membership_id
              ? "Renew Membership"
              : "Register Membership"}
          </DialogTitle>
          <DialogDescription>
            Select a member and plan. Dates are calculated automatically in IST
            and previous history is preserved.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label>Member</Label>
            <Select value={memberId} onValueChange={handleMemberChange}>
              <SelectTrigger>
                <SelectValue placeholder="Select a member...">
                  {selectedMember
                    ? `${selectedMember.full_name} – ${selectedMember.phone}`
                    : undefined}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.full_name} – {m.phone}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isEarlyRenewal && selectedMember?.latest_end_date ? (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-[#F59E0B]/15 p-3 text-xs text-amber-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                Early renewal detected: current plan ends on{" "}
                <strong>
                  {formatDisplayDate(selectedMember.latest_end_date)}
                </strong>
                . Start date has been stacked to the next day so no days are
                lost.
              </span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label>Membership Plan</Label>
            <Select value={planId} onValueChange={handlePlanChange}>
              <SelectTrigger>
                <SelectValue placeholder="Select a plan...">
                  {selectedPlan
                    ? `${selectedPlan.name} – ${formatINR(selectedPlan.price)}`
                    : undefined}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {activePlans.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} – {formatINR(p.price)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ms-start">Start Date</Label>
              <Input
                id="ms-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ms-end">End Date</Label>
              <Input
                id="ms-end"
                type="date"
                required
                disabled={!useCustomEndDate}
                value={finalEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#94A3B8]">
              <Checkbox
                checked={useCustomEndDate}
                onCheckedChange={(checked) => {
                  const enabled = checked === true;
                  setUseCustomEndDate(enabled);
                  if (enabled && !customEndDate) {
                    setCustomEndDate(computedEndDate);
                  }
                }}
              />
              Use Custom End Date
            </label>

            {selectedPlan ? (
              <span className="inline-flex items-center gap-1 text-xs text-[#94A3B8]">
                <Calendar className="h-3.5 w-3.5" />
                {formatDisplayDate(startDate)} → {formatDisplayDate(finalEndDate)}
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ms-fee">
                Membership Fee (₹){!isOwner ? " — Fixed" : ""}
              </Label>
              <Input
                id="ms-fee"
                type="number"
                min={0}
                step="0.01"
                disabled={!isOwner}
                value={
                  isOwner
                    ? feeOverride
                    : selectedPlan
                      ? String(selectedPlan.price)
                      : ""
                }
                onChange={(e) => setFeeOverride(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ms-due">Promised Due Date (Optional)</Label>
              <Input
                id="ms-due"
                type="date"
                value={paymentDueDate}
                onChange={(e) => setPaymentDueDate(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || activePlans.length === 0}
              className="bg-[#F97316] text-white hover:bg-[#EA580C]"
            >
              {submitting ? "Saving..." : "Save & Proceed to Payment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
