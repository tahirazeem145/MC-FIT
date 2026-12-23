"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Banknote, CheckCircle2, QrCode } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { collectPaymentAction } from "@/lib/payments/actions";
import type {
  PendingBalanceItem,
  UpiSettingsInfo,
} from "@/lib/payments/queries";
import { formatINR, getTodayIST } from "@/lib/utils/format";
import { cn } from "@/lib/utils";

interface CollectPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pendingBalances: PendingBalanceItem[];
  upiSettings: UpiSettingsInfo;
  initialMembershipId?: string;
}

export function CollectPaymentDialog({
  open,
  onOpenChange,
  pendingBalances,
  upiSettings,
  initialMembershipId = "",
}: CollectPaymentDialogProps) {
  const router = useRouter();
  const defaultItem =
    pendingBalances.find((p) => p.membership_id === initialMembershipId) ??
    pendingBalances[0];

  const [membershipId, setMembershipId] = useState(
    defaultItem?.membership_id ?? ""
  );
  const [amount, setAmount] = useState(
    defaultItem ? String(defaultItem.outstanding_amount) : ""
  );
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi">("cash");
  const [paymentDate, setPaymentDate] = useState(getTodayIST());
  const [transactionRef, setTransactionRef] = useState("");
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);

  const selected = pendingBalances.find(
    (p) => p.membership_id === membershipId
  );

  function handleSelectMembership(nextId: string | null) {
    const id = nextId ?? "";
    setMembershipId(id);
    const found = pendingBalances.find((p) => p.membership_id === id);
    if (found) {
      setAmount(String(found.outstanding_amount));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) {
      toast.error("Please select a membership with an outstanding balance.");
      return;
    }

    const numAmount = Number(amount);
    if (Number.isNaN(numAmount) || numAmount <= 0) {
      toast.error("Enter a valid payment amount greater than ₹0.");
      return;
    }

    if (numAmount > selected.outstanding_amount) {
      toast.error(
        `Amount cannot exceed remaining balance (${formatINR(selected.outstanding_amount)}).`
      );
      return;
    }

    setSubmitting(true);
    const res = await collectPaymentAction({
      membership_id: selected.membership_id,
      amount: numAmount,
      payment_method: paymentMethod,
      payment_date: paymentDate,
      transaction_ref: paymentMethod === "upi" ? transactionRef : "",
      idempotency_key: idempotencyKey,
    });
    setSubmitting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    if (res.whatsappStatus === "SENT" || res.whatsappStatus === "ALREADY_SENT") {
      toast.success(
        `Payment recorded! Bill ${res.billNumber ?? ""} sent to WhatsApp.`
      );
    } else if (res.whatsappStatus === "FAILED") {
      toast.warning(
        `Payment recorded! Bill ${res.billNumber ?? ""} saved (auto-WhatsApp failed — retry or share manually).`
      );
    } else {
      toast.success(
        `Payment recorded! Bill ${res.billNumber ?? ""} generated.`
      );
    }
    onOpenChange(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Collect Payment</DialogTitle>
          <DialogDescription>
            Record a full or partial installment. A unique bill number is
            generated automatically.
          </DialogDescription>
        </DialogHeader>

        {pendingBalances.length === 0 ? (
          <div className="py-6 text-center text-sm text-[#94A3B8]">
            All active memberships are fully paid!
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Member &amp; Membership</Label>
              <Select value={membershipId} onValueChange={handleSelectMembership}>
                <SelectTrigger>
                  <SelectValue placeholder="Select pending membership...">
                    {selected
                      ? `${selected.member_name} (${selected.plan_name}) – Due ${formatINR(selected.outstanding_amount)}`
                      : undefined}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {pendingBalances.map((p) => (
                    <SelectItem key={p.membership_id} value={p.membership_id}>
                      {p.member_name} ({p.plan_name}) — Due{" "}
                      {formatINR(p.outstanding_amount)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selected ? (
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#262B3D] bg-[#161923] p-3 text-xs">
                <div>
                  <p className="text-[#94A3B8]">Total Fee</p>
                  <p className="font-bold tabular-nums text-[#F8FAFC]">
                    {formatINR(selected.fee_amount)}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Paid So Far</p>
                  <p className="font-bold tabular-nums text-[#10B981]">
                    {formatINR(selected.total_paid)}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Remaining</p>
                  <p className="font-bold tabular-nums text-[#E11D48]">
                    {formatINR(selected.outstanding_amount)}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="pay-amount">Amount (₹)</Label>
                  {selected ? (
                    <button
                      type="button"
                      onClick={() =>
                        setAmount(String(selected.outstanding_amount))
                      }
                      className="text-[11px] font-semibold text-[#F97316] hover:underline"
                    >
                      Pay Full
                    </button>
                  ) : null}
                </div>
                <Input
                  id="pay-amount"
                  type="number"
                  min={1}
                  max={selected?.outstanding_amount}
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pay-date">Payment Date</Label>
                <Input
                  id="pay-date"
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                />
              </div>
            </div>

            {/* Payment Method Toggle */}
            <div className="space-y-1.5">
              <Label>Payment Method</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("cash")}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold transition",
                    paymentMethod === "cash"
                      ? "border-[#262B3D] bg-[#161923] text-white"
                      : "border-[#262B3D] bg-[#11131C]/95 text-[#E0E7FF] hover:bg-[#161923]"
                  )}
                >
                  <Banknote className="h-4 w-4" />
                  Cash
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("upi")}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-semibold transition",
                    paymentMethod === "upi"
                      ? "border-[#F97316] bg-[#F97316] text-white"
                      : "border-[#262B3D] bg-[#11131C]/95 text-[#E0E7FF] hover:bg-[#161923]"
                  )}
                >
                  <QrCode className="h-4 w-4" />
                  UPI / GPay
                </button>
              </div>
            </div>

            {/* Static UPI QR Display + Optional Transaction Reference */}
            {paymentMethod === "upi" ? (
              <div className="space-y-3 rounded-lg border border-orange-200 bg-orange-50/40 p-4">
                <div className="flex flex-col items-center text-center">
                  {upiSettings.upi_qr_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={upiSettings.upi_qr_url}
                      alt="MC FIT TRICHY UPI QR"
                      className="h-40 w-40 rounded-lg border border-neutral-200 bg-[#11131C]/95 object-contain p-2"
                    />
                  ) : (
                    <div className="flex h-28 w-28 flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 bg-[#11131C]/95 p-2 text-center text-[11px] text-[#94A3B8]">
                      <QrCode className="mb-1 h-6 w-6 text-[#94A3B8]" />
                      QR not uploaded yet
                    </div>
                  )}
                  <p className="mt-2 text-xs font-medium text-[#E0E7FF]">
                    UPI ID:{" "}
                    <span className="font-mono font-bold">
                      {upiSettings.upi_id || "Configure in Owner Settings"}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                    Verify the payment on your phone before confirming below.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="upi-ref">
                    Transaction Ref / UTR (Optional)
                  </Label>
                  <Input
                    id="upi-ref"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="e.g., 435612349876"
                  />
                </div>
              </div>
            ) : null}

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
                className="bg-[#F97316] text-white hover:bg-[#EA580C]"
              >
                <CheckCircle2 className="mr-1.5 h-4 w-4" />
                {submitting
                  ? "Recording..."
                  : paymentMethod === "upi"
                    ? "Confirm Payment Received"
                    : "Record Cash Payment"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
