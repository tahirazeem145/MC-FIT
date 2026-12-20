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
import { recordAdjustmentAction } from "@/lib/payments/actions";
import type { PaymentBillRow } from "@/lib/payments/queries";
import { formatINR } from "@/lib/utils/format";

interface AdjustmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payment: PaymentBillRow | null;
}

export function AdjustmentDialog({
  open,
  onOpenChange,
  payment,
}: AdjustmentDialogProps) {
  const router = useRouter();
  const [adjType, setAdjType] = useState<"refund" | "correction">("refund");
  const [amount, setAmount] = useState(
    payment ? String(-Math.abs(payment.amount)) : ""
  );
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!payment) return;

    setSubmitting(true);
    const numAmount =
      adjType === "refund" ? -Math.abs(Number(amount)) : Number(amount);

    const res = await recordAdjustmentAction({
      payment_id: payment.payment_id,
      amount: numAmount,
      adjustment_type: adjType,
      reason,
    });
    setSubmitting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success("Payment adjustment recorded with audit trail.");
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Record Refund / Adjustment</DialogTitle>
          <DialogDescription>
            Original payment {payment?.bill_number} (
            {payment ? formatINR(payment.amount) : ""}) is never overwritten.
            This creates a permanent audit-logged adjustment.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label>Adjustment Type</Label>
            <Select
              value={adjType}
              onValueChange={(v) =>
                setAdjType((v as "refund" | "correction") ?? "refund")
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="refund">Refund (Negative)</SelectItem>
                <SelectItem value="correction">Correction</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adj-amount">
              Amount (₹){adjType === "refund" ? " — deducted as refund" : ""}
            </Label>
            <Input
              id="adj-amount"
              type="number"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adj-reason">Reason (Required)</Label>
            <Textarea
              id="adj-reason"
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this refund or correction is being issued..."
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
            <Button type="submit" variant="destructive" disabled={submitting}>
              {submitting ? "Recording..." : "Confirm Adjustment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
