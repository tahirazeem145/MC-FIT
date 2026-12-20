"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createPlanAction, updatePlanAction } from "@/lib/memberships/actions";
import type { MembershipPlan } from "@/types/database";

interface PlanFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan?: MembershipPlan | null;
}

export function PlanFormDialog({
  open,
  onOpenChange,
  plan,
}: PlanFormDialogProps) {
  const router = useRouter();
  const isEditing = Boolean(plan);

  const [name, setName] = useState(plan?.name ?? "");
  const [durationType, setDurationType] = useState<"months" | "days">(
    plan?.duration_days ? "days" : "months"
  );
  const [durationValue, setDurationValue] = useState(
    String(plan?.duration_months ?? plan?.duration_days ?? 1)
  );
  const [price, setPrice] = useState(String(plan?.price ?? ""));
  const [description, setDescription] = useState(plan?.description ?? "");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      name,
      duration_type: durationType,
      duration_value: Number(durationValue),
      price: Number(price),
      description,
    };

    const res =
      isEditing && plan
        ? await updatePlanAction(plan.id, payload)
        : await createPlanAction(payload);

    setSubmitting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(
      isEditing ? "Membership plan updated." : "Membership plan created."
    );
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Membership Plan" : "Create Membership Plan"}
          </DialogTitle>
          <DialogDescription>
            Configure plan name, duration (months or custom days), and price in
            INR.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="plan-name">Plan Name</Label>
            <Input
              id="plan-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., 3 Months Transformation"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Duration Unit</Label>
              <Select
                value={durationType}
                onValueChange={(v) =>
                  setDurationType((v as "months" | "days") ?? "months")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="months">Months</SelectItem>
                  <SelectItem value="days">Custom Days</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="plan-duration">
                {durationType === "months" ? "Months" : "Days"}
              </Label>
              <Input
                id="plan-duration"
                type="number"
                min={1}
                required
                value={durationValue}
                onChange={(e) => setDurationValue(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="plan-price">Price (₹)</Label>
            <Input
              id="plan-price"
              type="number"
              min={0}
              step="0.01"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="3000"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="plan-desc">Description (Optional)</Label>
            <Textarea
              id="plan-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Includes general floor access and trainer guidance..."
            />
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
              disabled={submitting}
              className="bg-[#FF6B00] text-white hover:bg-[#e05e00]"
            >
              {submitting
                ? "Saving..."
                : isEditing
                  ? "Save Plan"
                  : "Create Plan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
