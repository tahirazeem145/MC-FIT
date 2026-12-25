"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, addMonths, format, parseISO } from "date-fns";
import {
  Banknote,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  QrCode,
  UserPlus,
} from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { registerCompleteMemberAction } from "@/lib/members/actions";
import type { UpiSettingsInfo } from "@/lib/payments/queries";
import { formatDisplayDate, formatINR, getTodayIST } from "@/lib/utils/format";
import type { MembershipPlan } from "@/types/database";
import { cn } from "@/lib/utils";

interface CompleteRegistrationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plans: MembershipPlan[];
  upiSettings: UpiSettingsInfo;
  isOwner: boolean;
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

function getDurationLabel(plan?: MembershipPlan): string {
  if (!plan) return "—";
  if (plan.duration_months) {
    return `${plan.duration_months} ${plan.duration_months === 1 ? "Month" : "Months"}`;
  }
  if (plan.duration_days) {
    return `${plan.duration_days} ${plan.duration_days === 1 ? "Day" : "Days"}`;
  }
  return "Custom";
}

export function CompleteRegistrationDialog({
  open,
  onOpenChange,
  plans,
  upiSettings,
  isOwner: _isOwner,
}: CompleteRegistrationDialogProps) {
  const router = useRouter();
  const activePlans = useMemo(() => plans.filter((p) => p.is_active), [plans]);
  const defaultPlan = activePlans[0];

  // Section A: Member Information
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "other" | "none">("none");
  const [joiningDate, setJoiningDate] = useState(getTodayIST());
  const [notes, setNotes] = useState("");
  const [whatsappReceiptConsent, setWhatsappReceiptConsent] = useState(true);
  const [whatsappMarketingConsent, setWhatsappMarketingConsent] = useState(true);

  // Section B: Membership Details
  const [assignMembership, setAssignMembership] = useState(true);
  const [planId, setPlanId] = useState(defaultPlan?.id ?? "");
  const [monthsInput, setMonthsInput] = useState(
    defaultPlan?.duration_months ? String(defaultPlan.duration_months) : "1"
  );
  const [dateMode, setDateMode] = useState<"auto" | "custom">("auto");
  const [startDate, setStartDate] = useState(getTodayIST());
  const [customEndDate, setCustomEndDate] = useState("");
  const [feeInput, setFeeInput] = useState(
    defaultPlan ? String(defaultPlan.price) : ""
  );

  // Section C: Payment Details
  const [amountPaidInput, setAmountPaidInput] = useState(
    defaultPlan ? String(defaultPlan.price) : ""
  );
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi">("cash");
  const [transactionRef, setTransactionRef] = useState("");
  const [upiConfirmed, setUpiConfirmed] = useState(false);

  // Submission & Idempotency
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID()
  );
  const [submitting, setSubmitting] = useState(false);

  function resetForm() {
    const today = getTodayIST();
    const firstPlan = activePlans[0];
    setFullName("");
    setPhone("");
    setEmail("");
    setGender("none");
    setJoiningDate(today);
    setNotes("");
    setWhatsappReceiptConsent(true);
    setWhatsappMarketingConsent(true);
    setAssignMembership(true);
    setPlanId(firstPlan?.id ?? "");
    setMonthsInput(
      firstPlan?.duration_months ? String(firstPlan.duration_months) : "1"
    );
    setDateMode("auto");
    setStartDate(today);
    setCustomEndDate(calculatePlanEndDate(today, firstPlan));
    setFeeInput(firstPlan ? String(firstPlan.price) : "");
    setAmountPaidInput(firstPlan ? String(firstPlan.price) : "");
    setPaymentMethod("cash");
    setTransactionRef("");
    setUpiConfirmed(false);
    setIdempotencyKey(crypto.randomUUID());
    setSubmitting(false);
  }

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      resetForm();
    }
    onOpenChange(nextOpen);
  }

  const selectedPlan = activePlans.find((p) => p.id === planId);
  const customMonths = useMemo(() => {
    const parsed = Math.floor(Number(monthsInput));
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
  }, [monthsInput]);

  const autoEndDate = useMemo(() => {
    if (!startDate) return "";
    const start = new Date(`${startDate}T00:00:00`);
    if (Number.isNaN(start.getTime())) return "";
    if (selectedPlan?.duration_days && !selectedPlan.duration_months) {
      return format(addDays(start, selectedPlan.duration_days), "yyyy-MM-dd");
    }
    return format(addMonths(start, customMonths), "yyyy-MM-dd");
  }, [startDate, customMonths, selectedPlan]);

  const finalEndDate =
    dateMode === "custom" && customEndDate ? customEndDate : autoEndDate;

  const totalFee = useMemo(() => {
    if (!assignMembership) return 0;
    const raw = Number(feeInput);
    return Number.isFinite(raw) && raw >= 0 ? raw : 0;
  }, [assignMembership, feeInput]);

  const amountPaid = useMemo(() => {
    if (!assignMembership) return 0;
    const raw = Number(amountPaidInput);
    return Number.isFinite(raw) && raw >= 0 ? raw : 0;
  }, [assignMembership, amountPaidInput]);

  const outstandingBalance = Math.max(totalFee - amountPaid, 0);

  const paymentStatusLabel = useMemo(() => {
    if (!assignMembership) return "No Membership";
    if (totalFee === 0 || amountPaid >= totalFee) return "Fully Paid";
    if (amountPaid > 0) return "Partially Paid";
    return "Pending Payment";
  }, [assignMembership, totalFee, amountPaid]);

  function handlePlanChange(nextId: string | null) {
    const id = nextId ?? "";
    setPlanId(id);
    const plan = activePlans.find((p) => p.id === id);
    if (plan) {
      setMonthsInput(String(plan.duration_months ?? 1));
      setFeeInput(String(plan.price));
      setAmountPaidInput(String(plan.price));
      if (dateMode === "custom") {
        setCustomEndDate(calculatePlanEndDate(startDate, plan));
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      toast.error("Full name must be at least 2 characters.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(trimmedPhone)) {
      toast.error("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    if (assignMembership) {
      if (!planId || !selectedPlan) {
        toast.error("Please select a membership package.");
        return;
      }
      if (!startDate || !finalEndDate || finalEndDate < startDate) {
        toast.error("Ending date cannot be before starting date.");
        return;
      }
      const parsedPaid = Number(amountPaidInput);
      if (Number.isNaN(parsedPaid) || parsedPaid < 0) {
        toast.error("Amount paid cannot be negative.");
        return;
      }
      if (parsedPaid > totalFee) {
        toast.error(
          `Amount paid cannot exceed membership fee (${formatINR(totalFee)}).`
        );
        return;
      }
      if (parsedPaid > 0 && paymentMethod === "upi" && !upiConfirmed) {
        toast.error(
          "Please verify and confirm the UPI payment before completing registration."
        );
        return;
      }
    }

    setSubmitting(true);
    const res = await registerCompleteMemberAction({
      full_name: trimmedName,
      phone: trimmedPhone,
      email: email.trim(),
      gender,
      joining_date: joiningDate,
      notes: notes.trim(),
      assign_membership: assignMembership,
      plan_id: assignMembership ? planId : "",
      date_mode: dateMode,
      start_date: assignMembership ? startDate : "",
      end_date: assignMembership ? finalEndDate : "",
      fee_override: assignMembership ? totalFee : undefined,
      amount_paid: assignMembership ? amountPaid : 0,
      payment_method: paymentMethod,
      transaction_ref: transactionRef.trim(),
      upi_confirmed: upiConfirmed,
      whatsapp_receipt_consent: whatsappReceiptConsent,
      whatsapp_marketing_consent: whatsappMarketingConsent,
      idempotency_key: idempotencyKey,
    });
    setSubmitting(false);

    if (res.error || !res.memberId) {
      toast.error(res.error ?? "Failed to complete registration.");
      return;
    }

    if (res.billNumber) {
      if (res.whatsappStatus === "SENT" || res.whatsappStatus === "ALREADY_SENT") {
        toast.success(
          `Registration complete! Bill ${res.billNumber} generated & PDF sent to WhatsApp.`
        );
      } else if (res.whatsappStatus === "FAILED") {
        toast.warning(
          `Registration complete! Bill ${res.billNumber} saved, but auto-WhatsApp failed (retry or share manually from Receipt).`
        );
      } else {
        toast.success(
          `Registration complete! Bill ${res.billNumber} generated.`
        );
      }
    } else {
      toast.success("Member registration completed!");
    }

    onOpenChange(false);
    router.push(`/members/${res.memberId}`);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto border-[#262B3D] bg-[#11131C] text-[#F8FAFC] sm:max-w-[720px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-extrabold text-[#F8FAFC]">
            <UserPlus className="h-5 w-5 text-[#F97316]" />
            Complete Member Registration
          </DialogTitle>
          <DialogDescription className="text-[#94A3B8]">
            Register member details, assign a membership package, and record
            initial payment in one step.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 pt-2">
          {/* SECTION A: MEMBER INFORMATION */}
          <section className="space-y-4 rounded-2xl border border-[#262B3D] bg-[#161923]/70 p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-[#262B3D] pb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                Section A — Member Information
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="reg_full_name">Full Name *</Label>
                <Input
                  id="reg_full_name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Viraj Kumar"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg_phone">Phone Number *</Label>
                <Input
                  id="reg_phone"
                  type="tel"
                  required
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg_email">Email Address (Optional)</Label>
                <Input
                  id="reg_email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="member@example.com"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Gender (Optional)</Label>
                <Select
                  value={gender}
                  onValueChange={(v) =>
                    setGender((v as "male" | "female" | "other" | "none") ?? "none")
                  }
                >
                  <SelectTrigger className="w-full border-[#262B3D] bg-[#161923] text-[#F8FAFC]">
                    <SelectValue placeholder="Select gender">
                      {gender === "none"
                        ? "Prefer not to say"
                        : gender.charAt(0).toUpperCase() + gender.slice(1)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="border-[#262B3D] bg-[#11131C] text-[#F8FAFC]">
                    <SelectItem value="none">Prefer not to say</SelectItem>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg_joining_date">Joining Date *</Label>
                <Input
                  id="reg_joining_date"
                  type="date"
                  required
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="reg_notes">Notes (Optional)</Label>
                <Textarea
                  id="reg_notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Health notes, fitness goals, or preferred batch..."
                />
              </div>

              <div className="space-y-2 rounded-xl border border-[#262B3D] bg-[#11131C] p-3 sm:col-span-2">
                <div className="flex items-start space-x-2.5">
                  <Checkbox
                    id="reg_wa_receipt_consent"
                    checked={whatsappReceiptConsent}
                    onCheckedChange={(v) => setWhatsappReceiptConsent(Boolean(v))}
                  />
                  <Label
                    htmlFor="reg_wa_receipt_consent"
                    className="cursor-pointer text-xs font-medium text-[#F8FAFC]"
                  >
                    Member consents to receive payment PDF receipts on WhatsApp
                  </Label>
                </div>
                <div className="flex items-start space-x-2.5">
                  <Checkbox
                    id="reg_wa_marketing_consent"
                    checked={whatsappMarketingConsent}
                    onCheckedChange={(v) => setWhatsappMarketingConsent(Boolean(v))}
                  />
                  <Label
                    htmlFor="reg_wa_marketing_consent"
                    className="cursor-pointer text-xs font-medium text-[#94A3B8]"
                  >
                    Member consents to receive membership expiry &amp; renewal reminders on WhatsApp
                  </Label>
                </div>
              </div>
            </div>
          </section>

          {/* Optional Toggle for Profile-Only Registration */}
          <div className="flex items-center space-x-2.5 rounded-xl border border-[#262B3D] bg-[#161923]/60 px-4 py-3">
            <Checkbox
              id="assign_membership_toggle"
              checked={assignMembership}
              onCheckedChange={(v) => setAssignMembership(Boolean(v))}
            />
            <Label
              htmlFor="assign_membership_toggle"
              className="cursor-pointer text-sm font-medium text-[#F8FAFC]"
            >
              Assign Membership Package &amp; Collect Initial Payment Now
            </Label>
          </div>

          {assignMembership ? (
            <>
              {/* SECTION B: MEMBERSHIP DETAILS */}
              <section className="space-y-4 rounded-2xl border border-[#262B3D] bg-[#161923]/70 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262B3D] pb-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                    Section B — Membership Details
                  </h3>
                  <Badge className="border-[#F97316]/30 bg-[#F97316]/15 text-xs text-[#F97316]">
                    Duration:{" "}
                    {selectedPlan?.duration_days && !selectedPlan.duration_months
                      ? getDurationLabel(selectedPlan)
                      : `${customMonths} ${customMonths === 1 ? "Month" : "Months"}`}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Membership Package *</Label>
                    <Select value={planId} onValueChange={handlePlanChange}>
                      <SelectTrigger className="w-full border-[#262B3D] bg-[#161923] text-[#F8FAFC]">
                        <SelectValue placeholder="Select a membership package...">
                          {selectedPlan
                            ? `${selectedPlan.name} – ${formatINR(selectedPlan.price)}`
                            : undefined}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="border-[#262B3D] bg-[#11131C] text-[#F8FAFC]">
                        {activePlans.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name} – {formatINR(p.price)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Date Mode Toggle */}
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Date Management</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDateMode("auto")}
                        className={cn(
                          "rounded-xl border px-3 py-2 text-xs font-semibold transition",
                          dateMode === "auto"
                            ? "border-[#F97316] bg-[#F97316]/15 text-[#F97316]"
                            : "border-[#262B3D] bg-[#11131C] text-[#94A3B8] hover:text-[#F8FAFC]"
                        )}
                      >
                        Automatic Date Calculation
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDateMode("custom");
                          if (!customEndDate) setCustomEndDate(autoEndDate);
                        }}
                        className={cn(
                          "rounded-xl border px-3 py-2 text-xs font-semibold transition",
                          dateMode === "custom"
                            ? "border-[#F97316] bg-[#F97316]/15 text-[#F97316]"
                            : "border-[#262B3D] bg-[#11131C] text-[#94A3B8] hover:text-[#F8FAFC]"
                        )}
                      >
                        Custom Date Selection
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reg_start_date">Starting Date *</Label>
                    <Input
                      id="reg_start_date"
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reg_end_date">Ending Date *</Label>
                    {dateMode === "custom" ? (
                      <Input
                        id="reg_end_date"
                        type="date"
                        required
                        min={startDate}
                        value={customEndDate || autoEndDate}
                        onChange={(e) => setCustomEndDate(e.target.value)}
                      />
                    ) : (
                      <div className="flex h-10 items-center gap-2 rounded-xl border border-[#262B3D] bg-[#11131C] px-3 text-sm font-medium text-[#F8FAFC]">
                        <Calendar className="h-4 w-4 text-[#F97316]" />
                        {finalEndDate ? formatDisplayDate(finalEndDate) : "—"}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reg_months">Duration (Months) *</Label>
                    <Input
                      id="reg_months"
                      type="number"
                      min="1"
                      max="60"
                      step="1"
                      required={assignMembership}
                      value={monthsInput}
                      onChange={(e) => setMonthsInput(e.target.value)}
                      placeholder="e.g. 1"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="reg_fee">Membership Fee (₹) *</Label>
                    <Input
                      id="reg_fee"
                      type="number"
                      min="0"
                      step="1"
                      required={assignMembership}
                      value={feeInput}
                      onChange={(e) => setFeeInput(e.target.value)}
                      placeholder="Enter amount (e.g. 1200)"
                    />
                  </div>
                </div>
              </section>

              {/* SECTION C: PAYMENT DETAILS */}
              <section className="space-y-4 rounded-2xl border border-[#262B3D] bg-[#161923]/70 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262B3D] pb-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                    Section C — Payment Details
                  </h3>
                  <Badge
                    className={cn(
                      "border text-xs",
                      paymentStatusLabel === "Fully Paid"
                        ? "border-[#10B981]/30 bg-[#10B981]/15 text-[#34D399]"
                        : paymentStatusLabel === "Partially Paid"
                          ? "border-[#F59E0B]/30 bg-[#F59E0B]/15 text-[#FCD34D]"
                          : "border-[#E11D48]/30 bg-[#E11D48]/15 text-[#FDA4AF]"
                    )}
                  >
                    {paymentStatusLabel}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#262B3D] bg-[#11131C] p-3">
                    <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
                      Total Fee
                    </p>
                    <p className="mt-1 text-lg font-extrabold tabular-nums text-[#F8FAFC]">
                      {formatINR(totalFee)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#262B3D] bg-[#11131C] p-3">
                    <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
                      Paid Now
                    </p>
                    <p className="mt-1 text-lg font-extrabold tabular-nums text-[#10B981]">
                      {formatINR(amountPaid)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#262B3D] bg-[#11131C] p-3">
                    <p className="text-[11px] font-semibold uppercase text-[#94A3B8]">
                      Outstanding Balance
                    </p>
                    <p className="mt-1 text-lg font-extrabold tabular-nums text-[#F97316]">
                      {formatINR(outstandingBalance)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="reg_amount_paid">Amount Paid Now (₹) *</Label>
                    <div className="flex gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setAmountPaidInput(String(totalFee))}
                        className="h-7 rounded-full border-[#262B3D] bg-[#11131C] px-2.5 text-xs text-[#F8FAFC]"
                      >
                        Full ({formatINR(totalFee)})
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setAmountPaidInput(String(Math.floor(totalFee / 2)))
                        }
                        className="h-7 rounded-full border-[#262B3D] bg-[#11131C] px-2.5 text-xs text-[#F8FAFC]"
                      >
                        50%
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setAmountPaidInput("0")}
                        className="h-7 rounded-full border-[#262B3D] bg-[#11131C] px-2.5 text-xs text-[#94A3B8]"
                      >
                        ₹0 (Pending)
                      </Button>
                    </div>
                  </div>
                  <Input
                    id="reg_amount_paid"
                    type="number"
                    min="0"
                    max={totalFee}
                    step="1"
                    value={amountPaidInput}
                    onChange={(e) => setAmountPaidInput(e.target.value)}
                  />
                </div>

                {amountPaid > 0 ? (
                  <>
                    <div className="space-y-1.5">
                      <Label>Payment Method *</Label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentMethod("cash");
                            setUpiConfirmed(false);
                          }}
                          className={cn(
                            "flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold transition",
                            paymentMethod === "cash"
                              ? "border-[#F97316] bg-[#F97316] text-white"
                              : "border-[#262B3D] bg-[#11131C] text-[#94A3B8] hover:text-[#F8FAFC]"
                          )}
                        >
                          <Banknote className="h-4 w-4" />
                          Cash
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentMethod("upi")}
                          className={cn(
                            "flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold transition",
                            paymentMethod === "upi"
                              ? "border-[#F97316] bg-[#F97316] text-white"
                              : "border-[#262B3D] bg-[#11131C] text-[#94A3B8] hover:text-[#F8FAFC]"
                          )}
                        >
                          <QrCode className="h-4 w-4" />
                          UPI / GPay
                        </button>
                      </div>
                    </div>

                    {paymentMethod === "upi" ? (
                      <div className="space-y-3 rounded-xl border border-[#F97316]/30 bg-[#11131C] p-4">
                        <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
                          {upiSettings.upi_qr_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={upiSettings.upi_qr_url}
                              alt="Gym UPI QR Code"
                              className="h-28 w-28 rounded-xl border border-[#262B3D] bg-white object-contain p-1"
                            />
                          ) : (
                            <div className="flex h-28 w-28 items-center justify-center rounded-xl border border-dashed border-[#262B3D] bg-[#161923] text-xs text-[#94A3B8]">
                              No QR uploaded
                            </div>
                          )}
                          <div className="space-y-1">
                            <p className="text-sm font-bold text-[#F8FAFC]">
                              {upiSettings.gym_name} — UPI / GPay
                            </p>
                            <p className="text-xs text-[#94A3B8]">
                              UPI ID:{" "}
                              <span className="font-mono font-semibold text-[#F8FAFC]">
                                {upiSettings.upi_id ?? "Configure in Settings"}
                              </span>
                            </p>
                            <p className="text-xs text-[#FCD34D]">
                              Verify money received in your UPI app before
                              confirming below.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start space-x-2.5 rounded-lg border border-[#262B3D] bg-[#161923] p-3">
                          <Checkbox
                            id="reg_upi_confirmed"
                            checked={upiConfirmed}
                            onCheckedChange={(v) => setUpiConfirmed(Boolean(v))}
                          />
                          <Label
                            htmlFor="reg_upi_confirmed"
                            className="cursor-pointer text-xs font-medium text-[#F8FAFC]"
                          >
                            I confirm {formatINR(amountPaid)} was received via
                            UPI / GPay.
                          </Label>
                        </div>
                      </div>
                    ) : null}

                    <div className="space-y-1.5">
                      <Label htmlFor="reg_tx_ref">
                        Transaction Reference (Optional)
                      </Label>
                      <Input
                        id="reg_tx_ref"
                        value={transactionRef}
                        onChange={(e) => setTransactionRef(e.target.value)}
                        placeholder={
                          paymentMethod === "upi"
                            ? "e.g. GPay UTR / Ref number"
                            : "Optional receipt / cash note"
                        }
                      />
                    </div>
                  </>
                ) : (
                  <p className="rounded-xl border border-[#262B3D] bg-[#11131C] px-3 py-2.5 text-xs text-[#94A3B8]">
                    Amount is ₹0 — membership will be marked{" "}
                    <span className="font-semibold text-[#FDA4AF]">
                      Pending Payment
                    </span>{" "}
                    and no zero-rupee payment record will be created.
                  </p>
                )}
              </section>
            </>
          ) : null}

          {/* SECTION D: FINAL REGISTRATION SUMMARY */}
          <section className="space-y-3 rounded-2xl border border-[#F97316]/35 bg-gradient-to-br from-[#161923] to-[#11131C] p-4 sm:p-5">
            <div className="flex items-center gap-2 border-b border-[#262B3D] pb-2">
              <ClipboardCheck className="h-4 w-4 text-[#F97316]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                Section D — Final Registration Summary
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
              <div>
                <p className="text-[#94A3B8]">Member Name</p>
                <p className="font-semibold text-[#F8FAFC]">
                  {fullName.trim() || "—"}
                </p>
              </div>
              <div>
                <p className="text-[#94A3B8]">Phone Number</p>
                <p className="font-mono font-semibold text-[#F8FAFC]">
                  {phone.trim() || "—"}
                </p>
              </div>
              <div>
                <p className="text-[#94A3B8]">Selected Membership</p>
                <p className="font-semibold text-[#E0E7FF]">
                  {assignMembership ? (selectedPlan?.name ?? "—") : "Profile Only"}
                </p>
              </div>
              {assignMembership ? (
                <>
                  <div>
                    <p className="text-[#94A3B8]">Starting Date</p>
                    <p className="font-semibold text-[#F8FAFC]">
                      {startDate ? formatDisplayDate(startDate) : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Ending Date</p>
                    <p className="font-semibold text-[#F8FAFC]">
                      {finalEndDate ? formatDisplayDate(finalEndDate) : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Membership Fee</p>
                    <p className="font-bold text-[#F8FAFC]">
                      {formatINR(totalFee)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Amount Paid</p>
                    <p className="font-bold text-[#10B981]">
                      {formatINR(amountPaid)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Outstanding Balance</p>
                    <p className="font-bold text-[#F97316]">
                      {formatINR(outstandingBalance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Method / Status</p>
                    <p className="font-semibold text-[#F8FAFC]">
                      {amountPaid > 0 ? paymentMethod.toUpperCase() : "None"} ·{" "}
                      {paymentStatusLabel}
                    </p>
                  </div>
                </>
              ) : null}
            </div>
          </section>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-11 rounded-full border-[#262B3D] bg-[#161923] text-[#F8FAFC] hover:bg-[#1E2331]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="h-11 rounded-full bg-[#F97316] px-6 font-bold text-white shadow-[0_4px_14px_rgba(249,115,22,0.35)] hover:bg-[#EA580C]"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Completing Registration...
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  COMPLETE REGISTRATION
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
